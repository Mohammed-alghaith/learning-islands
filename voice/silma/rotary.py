# Rotary position embedding, written here so that x-transformers and its 8 dependencies are not needed.
import torch
from torch import nn


class RotaryEmbedding(nn.Module):
    def __init__(self, dim):
        super().__init__()
        self.register_buffer("inv_freq", 1.0 / (10000 ** (torch.arange(0, dim, 2).float() / dim)))

    def forward_from_seq_len(self, n):
        f = torch.outer(torch.arange(n, device=self.inv_freq.device).type_as(self.inv_freq), self.inv_freq)
        return f.repeat_interleave(2, dim=-1), 1.0


def apply_rotary_pos_emb(t, freqs, scale=1):
    freqs = freqs[-t.shape[-2]:]
    a, b = t[..., ::2], t[..., 1::2]
    half = torch.stack((-b, a), dim=-1).flatten(-2)
    return (t * freqs.cos() * scale + half * freqs.sin() * scale).type(t.dtype)
