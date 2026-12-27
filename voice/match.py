# Is every recording the right words? Compares each clip with an older recording of every line (ref/mac); its own line should be the closest.
# Usage: SCRIPT=match.py ./speak.sh   -> prints "id seed rank distance ratio", worst first
import json, sys, wave
from pathlib import Path
import numpy as np, torch, torchaudio
H = Path(__file__).resolve().parent
idx = json.loads((H / "ref/index.json").read_text())
import os
FLOOR = float(os.environ.get("FLOOR", sys.argv[2] if len(sys.argv) > 2 else 40)); MODE = sys.argv[3] if len(sys.argv) > 3 else "cep"
MEL = torchaudio.transforms.MelSpectrogram(16000, 512, 400, 240, f_min=80, f_max=5000, n_mels=32)
def feat(p):  # loudness per band, with everything quieter than FLOOR dB below the peak treated as silence
    with wave.open(str(p)) as f: sr, x = f.getframerate(), np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
    x = torch.from_numpy(x.copy()); x = torchaudio.functional.resample(x, sr, 16000) if sr != 16000 else x
    m = 10 * torch.log10(MEL(x) + 1e-10); loud = m.mean(0); on = torch.nonzero(loud > loud.max() - 30).flatten(); m = m[:, on[0]:on[-1] + 1]
    tilt = m.amax(1, keepdim=True); m = (m - tilt).clamp(min=-FLOOR) / FLOOR + 1  # per-band peak = the voice's own colour
    if MODE == "cep": m = torchaudio.functional.create_dct(14, 32, "ortho").T @ m
    d = torchaudio.functional.compute_deltas(m[None])[0]
    return torch.cat([m, d * 2]).T.numpy()
ids = list(idx); mac = [feat(H / f"ref/mac/{i}.wav") for i in ids]; L = np.array([len(m) for m in mac]); W = L.max()
pad = np.zeros((len(ids), W, mac[0].shape[1]), np.float32)
for k, m in enumerate(mac): pad[k, :len(m)] = m
def dist(a):  # DTW against all lines at once
    c = np.sqrt(np.maximum(0, (a ** 2).sum(1)[:, None, None] + (pad ** 2).sum(2)[None] - 2 * np.einsum("id,kjd->ikj", a, pad))); D = np.full((len(ids), W + 1), np.inf); D[:, 0] = 0
    for i in range(len(a)):
        N = np.full_like(D, np.inf); up = np.minimum(D[:, 1:], D[:, :-1])
        for j in range(1, W + 1): N[:, j] = c[i][:, j - 1] + np.minimum(up[:, j - 1], N[:, j - 1])
        D = N
    return D[np.arange(len(ids)), L] / (len(a) + L)
rows = []
for f in sorted((H / "out").glob("*.wav")):
    i, seed, _ = f.name.split("."); s = np.array([idx[x]["set"] == "names" for x in ids]) == (idx[i]["set"] == "names"); d = np.where(s, dist(feat(f)), np.inf); me = ids.index(i)
    o = np.argsort(d); rows.append((int((d < d[me]).sum()) + 1, d[me] / np.partition(d, 1)[0 if d[me] > d.min() else 1], i, seed, d[me], idx[i]["text"], idx[ids[o[0]]]["text"]))
rows.sort(reverse=True); (H / "out/match.json").write_text(json.dumps([[r[2], r[3], r[0], float(r[4]), float(r[1])] for r in rows]))
r = np.array([x[0] for x in rows]); nm = np.array([idx[x[2]]["set"] == "names" for x in rows]); print("floor", FLOOR, MODE, "names median", np.median(r[nm]), "others median", np.median(r[~nm])); print(len(rows), "clips; own line closest:", int((r == 1).sum()), "in best 3:", int((r <= 3).sum()), "| lines compared:", len(ids))
for x in rows[:int(sys.argv[1]) if len(sys.argv) > 1 else 15]: print(x[0], f"{x[4]:.3f}", x[2], x[3], x[5], "| closest:", x[6])
