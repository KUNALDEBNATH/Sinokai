"""
train_scratch.py — TRAINING-TIME ONLY. Requires torch (pip install -r
requirements-train.txt). Run this once, locally or in a one-off job — it
is NOT part of the deployed Render service and torch is NOT in
requirements-lean.txt.

Pretrains + SFTs SinokaiGuideGPT (model_lite.py) from scratch on:
  1) the raw Sinokai site text (next-token pretraining — teaches English/
     company vocabulary and style)
  2) Q/A pairs built from knowledge/sinokai_kb.json (SFT — teaches the
     "answer about the company, grounded in a given context" behavior
     that guide_service.py relies on at inference time)

Honesty note: this is a ~41M-parameter model trained on a few thousand
words of real company copy plus templated Q/A. It will learn the
tokenizer, the company facts verbatim-ish, and basic instruction-following
shape. It will NOT have broad world knowledge or strong free-form
reasoning — that's a fundamental, not a tuning, limitation at this scale
and data volume. Quality scales with real data (FAQs, transcripts,
docs) and training steps; this script is the scaffold, not a finished
product. Run longer / on more data before relying on it for anything
client-facing.
"""
from __future__ import annotations
import argparse
import json
import random
import shutil
from pathlib import Path

import torch
from torch.utils.data import Dataset, DataLoader

from model_lite import LiteConfig, SinokaiGuideGPT
from tokenizer_lite import CharBPETokenizer

HERE = Path(__file__).parent
KB_PATH = HERE.parent / "guide" / "knowledge" / "sinokai_kb.json"
RAW_TEXT_PATH = HERE.parent / "guide" / "knowledge" / "raw_site_text.txt"
CUSTOMER_DATA_DIR = HERE.parent / "guide" / "knowledge" / "customer_data"
OUT_DIR = HERE / "checkpoints"


QUESTION_TEMPLATES = [
    "Tell me about {topic}.",
    "What does Sinokai offer for {topic}?",
    "How does Sinokai handle {topic}?",
    "Explain Sinokai's {topic}.",
    "What should a customer know about {topic}?",
    "Can you summarize {topic}?",
    "I need information about {topic}.",
    "How is {topic} managed?",
    "What is Sinokai's position on {topic}?",
]


def _topic_from_chunk(chunk):
    return chunk["id"].replace("-", " ").replace("_", " ").strip()


def _load_customer_documents():
    documents = []
    if not CUSTOMER_DATA_DIR.exists():
        return documents

    for path in sorted(CUSTOMER_DATA_DIR.iterdir()):
        if not path.is_file():
            continue
        if path.suffix.lower() == ".txt":
            text = path.read_text(encoding="utf-8").strip()
            if text:
                documents.append((path.stem, text))
        elif path.suffix.lower() == ".json":
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except json.JSONDecodeError:
                continue
            if isinstance(data, dict) and isinstance(data.get("chunks"), list):
                for index, chunk in enumerate(data["chunks"]):
                    text = chunk.get("text", "").strip() if isinstance(chunk, dict) else str(chunk).strip()
                    if text:
                        documents.append((chunk.get("id", f"{path.stem}-{index}") if isinstance(chunk, dict) else f"{path.stem}-{index}", text))
    return documents


def build_corpus(seed=1337):
    random.seed(seed)
    kb = json.loads(KB_PATH.read_text(encoding="utf-8"))
    raw = RAW_TEXT_PATH.read_text(encoding="utf-8") if RAW_TEXT_PATH.exists() else ""
    sft_pairs = []
    pretrain_texts = [raw] + [c["text"] for c in kb["chunks"]]

    for chunk in kb["chunks"]:
        topic = _topic_from_chunk(chunk)
        for template in QUESTION_TEMPLATES:
            question = template.format(topic=topic)
            sft_pairs.append((question, chunk["text"]))

    for topic, text in _load_customer_documents():
        topic_label = topic.replace("-", " ").replace("_", " ")
        pretrain_texts.append(text)
        for template in QUESTION_TEMPLATES[:6]:
            sft_pairs.append((template.format(topic=topic_label), text))

    return pretrain_texts, sft_pairs


class TokenDataset(Dataset):
    def __init__(self, token_seqs, seq_len):
        self.examples = []
        for ids in token_seqs:
            for i in range(0, max(1, len(ids) - seq_len), seq_len):
                chunk = ids[i:i + seq_len + 1]
                if len(chunk) >= 8:
                    self.examples.append(chunk)

    def __len__(self):
        return len(self.examples)

    def __getitem__(self, idx):
        chunk = self.examples[idx]
        x = chunk[:-1]
        y = chunk[1:]
        pad = (len(x), len(y))
        return x, y


def collate(batch, pad_id):
    maxlen = max(len(x) for x, _ in batch)
    xs, ys = [], []
    for x, y in batch:
        xs.append(x + [pad_id] * (maxlen - len(x)))
        ys.append(y + [-100] * (maxlen - len(y)))
    return torch.tensor(xs, dtype=torch.long), torch.tensor(ys, dtype=torch.long)


def evaluate(model, data_loader, device):
    model.eval()
    total_loss = 0.0
    batches = 0
    with torch.no_grad():
        for x, y in data_loader:
            x, y = x.to(device), y.to(device)
            _, loss = model(x, y)
            total_loss += loss.item()
            batches += 1
    model.train()
    return total_loss / max(1, batches)


def main(steps=3000, batch_size=16, lr=3e-4, cfg=None,
         device=None, seed=1337):
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)

    cfg = cfg or LiteConfig()
    device = device or ("cuda" if torch.cuda.is_available() else "cpu")
    pretrain_texts, sft_pairs = build_corpus(seed)

    random.shuffle(sft_pairs)
    val_count = max(1, len(sft_pairs) // 10)
    val_pairs = sft_pairs[:val_count]
    train_pairs = sft_pairs[val_count:]

    tok = CharBPETokenizer()
    all_texts = pretrain_texts + [q + " " + a for q, a in sft_pairs]
    tok.train(all_texts, vocab_size=cfg.vocab_size)

    train_seqs = [
        tok.encode(text, add_bos=True, add_eos=True)
        for text in pretrain_texts
    ]
    train_seqs += [
        tok.encode(
            f"<ctx>{answer}<sep><faq>{question}<sep>{answer}",
            add_bos=True,
            add_eos=True,
        )
        for question, answer in train_pairs
    ]
    val_seqs = [
        tok.encode(
            f"<ctx>{answer}<sep><faq>{question}<sep>{answer}",
            add_bos=True,
            add_eos=True,
        )
        for question, answer in val_pairs
    ]

    seq_len = min(cfg.max_seq_len, 128)
    train_ds = TokenDataset(train_seqs, seq_len=seq_len)
    val_ds = TokenDataset(val_seqs, seq_len=seq_len)
    train_dl = DataLoader(
        train_ds,
        batch_size=batch_size,
        shuffle=True,
        collate_fn=lambda batch: collate(batch, tok.pad_id),
    )
    val_dl = DataLoader(
        val_ds,
        batch_size=batch_size,
        shuffle=False,
        collate_fn=lambda batch: collate(batch, tok.pad_id),
    )

    model = SinokaiGuideGPT(cfg).to(device)
    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=lr,
        betas=(0.9, 0.95),
        weight_decay=0.01,
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
        optimizer,
        T_max=max(1, steps),
        eta_min=lr * 0.05,
    )
    scaler = torch.amp.GradScaler("cuda", enabled=device.startswith("cuda"))

    print(f"Device: {device}")
    print(f"Model params: {model.num_params():,}")
    print(f"Training examples: {len(train_seqs):,}")
    print(f"Validation examples: {len(val_seqs):,}")
    print(f"Customer data folder: {CUSTOMER_DATA_DIR}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    best_val = float("inf")
    step = 0
    model.train()

    while step < steps:
        for x, y in train_dl:
            if step >= steps:
                break
            x, y = x.to(device), y.to(device)
            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast(
                device_type="cuda",
                dtype=torch.float16,
                enabled=device.startswith("cuda"),
            ):
                _, loss = model(x, y)
            scaler.scale(loss).backward()
            scaler.unscale_(optimizer)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(optimizer)
            scaler.update()
            scheduler.step()

            if step % 25 == 0:
                print(
                    f"step {step:4d}/{steps:4d} "
                    f"loss {loss.item():.4f} "
                    f"lr {scheduler.get_last_lr()[0]:.2e}"
                )

            if (step + 1) % 250 == 0:
                val_loss = evaluate(model, val_dl, device)
                print(f"step {step + 1:4d}  validation loss {val_loss:.4f}")
                if val_loss < best_val:
                    best_val = val_loss
                    torch.save(model.state_dict(), OUT_DIR / "sinokai_guide.pt")
                    tok.save(OUT_DIR / "tokenizer.json")
                    (OUT_DIR / "config.json").write_text(
                        json.dumps(cfg.__dict__),
                        encoding="utf-8",
                    )
                model.train()
            step += 1

    if not (OUT_DIR / "sinokai_guide.pt").exists():
        torch.save(model.state_dict(), OUT_DIR / "sinokai_guide.pt")
        tok.save(OUT_DIR / "tokenizer.json")
        (OUT_DIR / "config.json").write_text(
            json.dumps(cfg.__dict__),
            encoding="utf-8",
        )
    else:
        model.load_state_dict(torch.load(
            OUT_DIR / "sinokai_guide.pt",
            map_location=device,
        ))

    final_val = evaluate(model, val_dl, device)
    (OUT_DIR / "training_summary.json").write_text(
        json.dumps({
            "device": device,
            "parameters": model.num_params(),
            "steps": steps,
            "batch_size": batch_size,
            "learning_rate": lr,
            "seed": seed,
            "validation_loss": final_val,
            "training_examples": len(train_seqs),
            "validation_examples": len(val_seqs),
            "customer_data_folder": str(CUSTOMER_DATA_DIR),
        }, indent=2),
        encoding="utf-8",
    )
    print(f"Best/ final validation loss: {best_val:.4f} / {final_val:.4f}")
    print(f"Saved best checkpoint -> {OUT_DIR}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--steps", type=int, default=3000)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--seed", type=int, default=1337)
    parser.add_argument("--device", default=None)
    args = parser.parse_args()
    main(
        steps=args.steps,
        batch_size=args.batch_size,
        lr=args.lr,
        seed=args.seed,
        device=args.device,
    )
