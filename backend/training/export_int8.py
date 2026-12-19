"""
export_int8.py — TRAINING-TIME ONLY. Requires torch to load the
checkpoint; writes a torch-free .npz that numpy_infer.py can load.

Per-output-row symmetric int8 quantization: for each weight matrix
W [out, in], scale[o] = max(|W[o, :]|) / 127, stored as int8(round(W/scale)).
Embedding is quantized per-row (per-token) the same way.

Usage:
    python export_int8.py --ckpt checkpoints/sinokai_guide.pt \
                           --config checkpoints/config.json \
                           --out production/weights_int8.npz
"""
from __future__ import annotations
import argparse
import json
import shutil
from pathlib import Path

import numpy as np
import torch

from model_lite import LiteConfig, SinokaiGuideGPT


def quantize_rows(w: np.ndarray):
    scale = np.maximum(np.abs(w).max(axis=1), 1e-8) / 127.0
    q = np.round(w / scale[:, None]).astype(np.int8)
    return q, scale.astype(np.float32)


def main(ckpt_path: str, config_path: str, out_path: str):
    cfg_dict = json.loads(Path(config_path).read_text())
    cfg = LiteConfig(**cfg_dict)
    model = SinokaiGuideGPT(cfg)
    model.load_state_dict(torch.load(ckpt_path, map_location="cpu"))
    model.eval()
    sd = model.state_dict()

    out = {}
    emb = sd["tok_emb.weight"].numpy()
    q, s = quantize_rows(emb)
    out["tok_emb"], out["tok_emb.scale"] = q, s
    out["norm_out.weight"] = sd["norm_out.weight"].numpy().astype(np.float16)

    name_map = {
        "attn.wq": "attn.wq.weight", "attn.wk": "attn.wk.weight",
        "attn.wv": "attn.wv.weight", "attn.wo": "attn.wo.weight",
        "ffn.w1": "ffn.w1.weight", "ffn.w2": "ffn.w2.weight", "ffn.w3": "ffn.w3.weight",
    }
    for i in range(cfg.n_layers):
        p = f"blocks.{i}."
        out[f"layer{i}.norm1.weight"] = sd[p + "norm1.weight"].numpy().astype(np.float16)
        out[f"layer{i}.norm2.weight"] = sd[p + "norm2.weight"].numpy().astype(np.float16)
        for short, full in name_map.items():
            w = sd[p + full].numpy()
            q, s = quantize_rows(w)
            out[f"layer{i}.{short}"] = q
            out[f"layer{i}.{short}.scale"] = s

    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(out_path, **out)

    config_out = Path(out_path).with_name("config.json")
    config_out.write_text(json.dumps(cfg.__dict__))

    tok_src = Path(ckpt_path).parent / "tokenizer.json"
    if tok_src.exists():
        shutil.copy(tok_src, Path(out_path).with_name("tokenizer.json"))

    disk_mb = Path(out_path).stat().st_size / 1e6
    raw_params = model.num_params()
    print(f"Exported {raw_params:,} params -> {out_path} ({disk_mb:.1f} MB int8-compressed)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--ckpt", default="checkpoints/sinokai_guide.pt")
    ap.add_argument("--config", default="checkpoints/config.json")
    ap.add_argument("--out", default="../guide/production/weights_int8.npz")
    args = ap.parse_args()
    main(args.ckpt, args.config, args.out)
