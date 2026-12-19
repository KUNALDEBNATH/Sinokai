"""
numpy_infer.py
──────────────────────────────────────────────────────────────────────────
Production inference engine for the Sinokai scratch LLM — NumPy only.

This intentionally does NOT import torch / transformers / sentence-
transformers / faiss. Those are training-time or old full-stack
dependencies; none of them are needed to run a trained, quantized model
forward. That's the single biggest lever for the 700-800MB disk budget:
torch's CPU wheel alone typically costs several hundred MB installed,
transformers + sentence-transformers add more on top, and none of it is
required once a model is trained and exported.

Weights ship as int8 (per-output-row symmetric quantization) in a single
.npz file. At load time we dequantize once into float32 NumPy arrays, so
matmuls run through NumPy's BLAS backend at normal speed. That means:
  - disk footprint  = int8 size   (what ships in the repo / Docker image)
  - runtime RAM     = ~4x disk    (float32 working copy, held once per
                                    process — see README_DEPLOY.md for the
                                    measured numbers)

Architecture matches SalesIntellect/scratch_llm.py's style: RMSNorm,
RoPE, grouped-query attention, SwiGLU FFN — minus the RETRO-style chunked
cross-attention, which is replaced by simple prompt-level RAG (the
retrieved company text is concatenated into the prompt instead of fused
inside the network). That's a deliberate simplification: it's far easier
to keep correct and audit, at a small cost in elegance.
"""

from __future__ import annotations
import json
import math
from pathlib import Path
from typing import List, Optional

import numpy as np

from .tokenizer_lite import CharBPETokenizer


def _softmax(x: np.ndarray, axis: int = -1) -> np.ndarray:
    x = x - np.max(x, axis=axis, keepdims=True)
    e = np.exp(x)
    return e / np.sum(e, axis=axis, keepdims=True)


def _rms_norm(x: np.ndarray, weight: np.ndarray, eps: float = 1e-6) -> np.ndarray:
    var = np.mean(x * x, axis=-1, keepdims=True)
    return (x / np.sqrt(var + eps)) * weight


def _silu(x: np.ndarray) -> np.ndarray:
    return x / (1.0 + np.exp(-x))


def _rope_cache(seq_len: int, head_dim: int, theta: float = 10000.0):
    inv_freq = 1.0 / (theta ** (np.arange(0, head_dim, 2, dtype=np.float32) / head_dim))
    t = np.arange(seq_len, dtype=np.float32)
    freqs = np.outer(t, inv_freq)                      # [seq, head_dim/2]
    return np.cos(freqs), np.sin(freqs)                  # each [seq, head_dim/2]


def _apply_rope(x: np.ndarray, cos: np.ndarray, sin: np.ndarray) -> np.ndarray:
    # x: [n_heads, seq, head_dim]
    half = x.shape[-1] // 2
    x1, x2 = x[..., :half], x[..., half:]
    cos = cos[None, :, :]
    sin = sin[None, :, :]
    out1 = x1 * cos - x2 * sin
    out2 = x2 * cos + x1 * sin
    return np.concatenate([out1, out2], axis=-1)


class QuantLinear:
    """int8-on-disk, float32-in-RAM linear layer (no bias, matches SwiGLU/attn projections)."""

    def __init__(self, w_int8: np.ndarray, scale: np.ndarray):
        # Dequantize once at load; see module docstring for the RAM trade-off.
        self.weight = (w_int8.astype(np.float32) * scale[:, None])  # [out, in]

    def __call__(self, x: np.ndarray) -> np.ndarray:
        return x @ self.weight.T


class TransformerBlock:
    def __init__(self, w, i, cfg):
        p = f"layer{i}."
        self.norm1 = w[p + "norm1.weight"]
        self.norm2 = w[p + "norm2.weight"]
        self.wq = QuantLinear(w[p + "attn.wq"], w[p + "attn.wq.scale"])
        self.wk = QuantLinear(w[p + "attn.wk"], w[p + "attn.wk.scale"])
        self.wv = QuantLinear(w[p + "attn.wv"], w[p + "attn.wv.scale"])
        self.wo = QuantLinear(w[p + "attn.wo"], w[p + "attn.wo.scale"])
        self.w1 = QuantLinear(w[p + "ffn.w1"], w[p + "ffn.w1.scale"])  # gate
        self.w2 = QuantLinear(w[p + "ffn.w2"], w[p + "ffn.w2.scale"])  # down
        self.w3 = QuantLinear(w[p + "ffn.w3"], w[p + "ffn.w3.scale"])  # up
        self.n_heads = cfg["n_heads"]
        self.n_kv_heads = cfg["n_kv_heads"]
        self.head_dim = cfg["d_model"] // cfg["n_heads"]
        self.group = self.n_heads // self.n_kv_heads

    def attn(self, x: np.ndarray, cos, sin) -> np.ndarray:
        seq, d = x.shape
        q = self.wq(x).reshape(seq, self.n_heads, self.head_dim).transpose(1, 0, 2)
        k = self.wk(x).reshape(seq, self.n_kv_heads, self.head_dim).transpose(1, 0, 2)
        v = self.wv(x).reshape(seq, self.n_kv_heads, self.head_dim).transpose(1, 0, 2)
        q = _apply_rope(q, cos, sin)
        k = _apply_rope(k, cos, sin)
        k = np.repeat(k, self.group, axis=0)
        v = np.repeat(v, self.group, axis=0)
        scores = (q @ k.transpose(0, 2, 1)) / math.sqrt(self.head_dim)
        mask = np.triu(np.full((seq, seq), -1e9, dtype=np.float32), k=1)
        scores = scores + mask[None, :, :]
        probs = _softmax(scores, axis=-1)
        out = probs @ v                                   # [n_heads, seq, head_dim]
        out = out.transpose(1, 0, 2).reshape(seq, d)
        return self.wo(out)

    def ffn(self, x: np.ndarray) -> np.ndarray:
        return self.w2(_silu(self.w1(x)) * self.w3(x))

    def forward(self, x: np.ndarray, cos, sin) -> np.ndarray:
        x = x + self.attn(_rms_norm(x, self.norm1), cos, sin)
        x = x + self.ffn(_rms_norm(x, self.norm2))
        return x


class SinokaiGuideModel:
    """Loads a quantized .npz + config.json and generates text — NumPy only."""

    def __init__(self, weights_path: str, config_path: str, tokenizer_path: str):
        self.cfg = json.loads(Path(config_path).read_text())
        w = np.load(weights_path)
        self.tok_emb_int8 = w["tok_emb"]
        self.tok_emb_scale = w["tok_emb.scale"]
        self.tok_emb = self.tok_emb_int8.astype(np.float32) * self.tok_emb_scale[:, None]
        self.norm_out = w["norm_out.weight"]
        self.blocks = [TransformerBlock(w, i, self.cfg) for i in range(self.cfg["n_layers"])]
        self.tokenizer = CharBPETokenizer.load(tokenizer_path)
        self.head_dim = self.cfg["d_model"] // self.cfg["n_heads"]

    def _forward(self, ids: np.ndarray) -> np.ndarray:
        seq = len(ids)
        x = self.tok_emb[ids]                              # [seq, d_model]
        cos, sin = _rope_cache(seq, self.head_dim, self.cfg.get("rope_theta", 10000.0))
        for block in self.blocks:
            x = block.forward(x, cos, sin)
        x = _rms_norm(x, self.norm_out)
        logits = x @ self.tok_emb.T                          # tied weights
        return logits                                       # [seq, vocab]

    def generate(self, prompt: str, max_new_tokens: int = 80,
                 temperature: float = 0.7, top_k: int = 40) -> str:
        ids = self.tokenizer.encode(prompt, add_bos=True)
        prompt_len = len(ids)
        max_len = self.cfg["max_seq_len"]
        for _ in range(max_new_tokens):
            window = ids[-max_len:]
            logits = self._forward(np.array(window, dtype=np.int64))
            next_logits = logits[-1] / max(temperature, 1e-5)
            if top_k > 0:
                top_idx = np.argpartition(next_logits, -top_k)[-top_k:]
                mask = np.full_like(next_logits, -1e9)
                mask[top_idx] = next_logits[top_idx]
                next_logits = mask
            probs = _softmax(next_logits)
            next_id = int(np.random.choice(len(probs), p=probs))
            ids.append(next_id)
            if next_id == self.tokenizer.eos_id:
                break
        return self.tokenizer.decode(ids[prompt_len:])
