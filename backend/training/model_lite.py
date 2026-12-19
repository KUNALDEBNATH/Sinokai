"""
model_lite.py — TRAINING-TIME ONLY. Requires torch. Never imported by the
deployed app; numpy_infer.py is the production counterpart and must stay
numerically equivalent to this.

Same architecture family as SalesIntellect/scratch_llm.py::SalesGPT —
RMSNorm, RoPE, grouped-query attention, SwiGLU FFN, tied embeddings — sized
down to a budget that keeps int8 weights comfortably inside the 700-800MB
disk target even after Django/numpy/scikit-learn are accounted for.

Default config (~41M params):
  vocab=16000  d_model=512  n_heads=8  n_kv_heads=2  n_layers=12  d_ff=2048
  -> int8 weights  ≈ 41 MB on disk,  ≈ 165 MB once dequantized to float32 in RAM.
"""
from __future__ import annotations
from dataclasses import dataclass
import math
import torch
import torch.nn as nn
import torch.nn.functional as F


@dataclass
class LiteConfig:
    vocab_size: int = 16000
    d_model: int = 512
    n_heads: int = 8
    n_kv_heads: int = 2
    n_layers: int = 12
    d_ff: int = 2048
    max_seq_len: int = 512
    rope_theta: float = 10000.0


def rotate_half(x):
    half = x.shape[-1] // 2
    x1, x2 = x[..., :half], x[..., half:]
    return x1, x2


def apply_rope(x, cos, sin):
    x1, x2 = rotate_half(x)
    return torch.cat([x1 * cos - x2 * sin, x2 * cos + x1 * sin], dim=-1)


class RMSNorm(nn.Module):
    def __init__(self, d, eps=1e-6):
        super().__init__()
        self.weight = nn.Parameter(torch.ones(d))
        self.eps = eps

    def forward(self, x):
        var = x.pow(2).mean(-1, keepdim=True)
        return x * torch.rsqrt(var + self.eps) * self.weight


class GQAttention(nn.Module):
    def __init__(self, cfg: LiteConfig):
        super().__init__()
        self.h, self.kvh = cfg.n_heads, cfg.n_kv_heads
        self.hd = cfg.d_model // cfg.n_heads
        self.wq = nn.Linear(cfg.d_model, cfg.n_heads * self.hd, bias=False)
        self.wk = nn.Linear(cfg.d_model, cfg.n_kv_heads * self.hd, bias=False)
        self.wv = nn.Linear(cfg.d_model, cfg.n_kv_heads * self.hd, bias=False)
        self.wo = nn.Linear(cfg.n_heads * self.hd, cfg.d_model, bias=False)

    def forward(self, x, cos, sin):
        b, s, _ = x.shape
        q = self.wq(x).view(b, s, self.h, self.hd).transpose(1, 2)
        k = self.wk(x).view(b, s, self.kvh, self.hd).transpose(1, 2)
        v = self.wv(x).view(b, s, self.kvh, self.hd).transpose(1, 2)
        q, k = apply_rope(q, cos, sin), apply_rope(k, cos, sin)
        rep = self.h // self.kvh
        k = k.repeat_interleave(rep, dim=1)
        v = v.repeat_interleave(rep, dim=1)
        out = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        out = out.transpose(1, 2).contiguous().view(b, s, -1)
        return self.wo(out)


class SwiGLU(nn.Module):
    def __init__(self, cfg: LiteConfig):
        super().__init__()
        self.w1 = nn.Linear(cfg.d_model, cfg.d_ff, bias=False)
        self.w2 = nn.Linear(cfg.d_ff, cfg.d_model, bias=False)
        self.w3 = nn.Linear(cfg.d_model, cfg.d_ff, bias=False)

    def forward(self, x):
        return self.w2(F.silu(self.w1(x)) * self.w3(x))


class Block(nn.Module):
    def __init__(self, cfg: LiteConfig):
        super().__init__()
        self.norm1 = RMSNorm(cfg.d_model)
        self.attn = GQAttention(cfg)
        self.norm2 = RMSNorm(cfg.d_model)
        self.ffn = SwiGLU(cfg)

    def forward(self, x, cos, sin):
        x = x + self.attn(self.norm1(x), cos, sin)
        x = x + self.ffn(self.norm2(x))
        return x


class SinokaiGuideGPT(nn.Module):
    def __init__(self, cfg: LiteConfig):
        super().__init__()
        self.cfg = cfg
        self.tok_emb = nn.Embedding(cfg.vocab_size, cfg.d_model)
        self.blocks = nn.ModuleList([Block(cfg) for _ in range(cfg.n_layers)])
        self.norm_out = RMSNorm(cfg.d_model)
        self.head_dim = cfg.d_model // cfg.n_heads
        inv_freq = 1.0 / (cfg.rope_theta ** (torch.arange(0, self.head_dim, 2).float() / self.head_dim))
        self.register_buffer("inv_freq", inv_freq, persistent=False)

    def _rope(self, seq_len, device):
        t = torch.arange(seq_len, device=device).float()
        freqs = torch.outer(t, self.inv_freq.to(device))
        cos, sin = freqs.cos()[None, None], freqs.sin()[None, None]
        return cos, sin

    def forward(self, input_ids, targets=None):
        b, s = input_ids.shape
        x = self.tok_emb(input_ids)
        cos, sin = self._rope(s, input_ids.device)
        for blk in self.blocks:
            x = blk(x, cos, sin)
        x = self.norm_out(x)
        logits = x @ self.tok_emb.weight.T  # tied weights
        loss = None
        if targets is not None:
            loss = F.cross_entropy(logits.view(-1, logits.size(-1)), targets.view(-1),
                                    ignore_index=-100)
        return logits, loss

    def num_params(self):
        return sum(p.numel() for p in self.parameters())
