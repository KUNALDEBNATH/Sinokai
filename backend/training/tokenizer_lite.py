"""
tokenizer_lite.py
──────────────────────────────────────────────────────────────────────────
Standalone copy of the CharBPETokenizer from SalesIntellect/scratch_llm.py.

No torch, no numpy, no third-party dependency at all — just stdlib
(re, json, collections). This is what makes it safe to import both in the
training script (where torch is present) and in the production numpy-only
inference engine (where it must NOT pull torch in).
"""

from __future__ import annotations
import json
import re
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple

PAD, UNK, BOS, EOS, SEP = "<pad>", "<unk>", "<bos>", "<eos>", "<sep>"
TASK_TOKENS: List[str] = ["<faq>", "<doc>", "<ctx>"]


class CharBPETokenizer:
    def __init__(self):
        self.vocab: Dict[str, int] = {}
        self.id2tok: Dict[int, str] = {}
        self.merges: List[Tuple[str, str]] = []
        self._trained = False

    def train(self, texts: List[str], vocab_size: int = 2000) -> None:
        corpus = " ".join(texts)
        special = {PAD, UNK, BOS, EOS, SEP} | set(TASK_TOKENS)
        chars = sorted(set(corpus))
        all_syms: set = set(chars) | special

        word_freq: Counter = Counter()
        for word in re.findall(r"\S+", corpus):
            word_freq[word] += 1

        def w2s(w: str) -> Tuple[str, ...]:
            return tuple(list(w[:-1]) + [w[-1] + "</w>"]) if w else ()

        word_splits = {w: (w2s(w), c) for w, c in word_freq.items()}
        merges: List[Tuple[str, str]] = []
        target = vocab_size - len(special)
        n_merges = max(0, target - len(all_syms))

        for _ in range(n_merges):
            pair_cnt: Counter = Counter()
            for word, (syms, cnt) in word_splits.items():
                for a, b in zip(syms, syms[1:]):
                    pair_cnt[(a, b)] += cnt
            if not pair_cnt:
                break
            best = pair_cnt.most_common(1)[0][0]
            merges.append(best)
            new_sym = best[0] + best[1]
            all_syms.add(new_sym)
            new_splits = {}
            for word, (syms, cnt) in word_splits.items():
                new_syms, i = [], 0
                while i < len(syms):
                    if i < len(syms) - 1 and (syms[i], syms[i + 1]) == best:
                        new_syms.append(new_sym)
                        i += 2
                    else:
                        new_syms.append(syms[i])
                        i += 1
                new_splits[word] = (tuple(new_syms), cnt)
            word_splits = new_splits

        all_toks = [PAD, UNK, BOS, EOS, SEP] + TASK_TOKENS + sorted(
            s for s in all_syms if s not in special
        )
        self.vocab = {t: i for i, t in enumerate(all_toks)}
        self.id2tok = {i: t for t, i in self.vocab.items()}
        self.merges = merges
        self._trained = True

    def _tokenize_word(self, word: str) -> List[str]:
        if not word:
            return []
        syms = list(word[:-1]) + [word[-1] + "</w>"]
        for a, b in self.merges:
            new_sym, new_syms, i = a + b, [], 0
            while i < len(syms):
                if i < len(syms) - 1 and syms[i] == a and syms[i + 1] == b:
                    new_syms.append(new_sym)
                    i += 2
                else:
                    new_syms.append(syms[i])
                    i += 1
            syms = new_syms
        return syms

    def encode(self, text: str, add_bos: bool = False, add_eos: bool = False) -> List[int]:
        tokens: List[str] = []
        if add_bos:
            tokens.append(BOS)
        for word in re.findall(r"\S+|\n", text):
            tokens.extend(self._tokenize_word(word))
            tokens.append(" ")
        if add_eos:
            tokens.append(EOS)
        unk_id = self.vocab.get(UNK, 1)
        return [self.vocab.get(t, unk_id) for t in tokens if t]

    def decode(self, ids: List[int]) -> str:
        toks = [self.id2tok.get(i, UNK) for i in ids]
        text = "".join(toks)
        text = text.replace("</w>", " ").replace(" \n ", "\n")
        for sp in (BOS, EOS, PAD, SEP, UNK):
            text = text.replace(sp, "")
        return text.strip()

    def save(self, path) -> None:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        data = {"vocab": self.vocab, "merges": [list(m) for m in self.merges]}
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    @classmethod
    def load(cls, path) -> "CharBPETokenizer":
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        tok = cls()
        tok.vocab = data["vocab"]
        tok.id2tok = {int(v): k for k, v in tok.vocab.items()}
        tok.merges = [tuple(m) for m in data["merges"]]
        tok._trained = True
        return tok

    @property
    def pad_id(self) -> int: return self.vocab[PAD]
    @property
    def bos_id(self) -> int: return self.vocab[BOS]
    @property
    def eos_id(self) -> int: return self.vocab[EOS]
