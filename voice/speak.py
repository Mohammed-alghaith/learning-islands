# Turns {"name": "arabic text"} into out/<name>.<seed>.wav with SILMA TTS v1. Run it through speak.sh, never directly.
import json, re, sys, time, types, warnings, wave
from pathlib import Path

warnings.filterwarnings("ignore")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
for name, attr in (("encodec", "EncodecModel"), ("huggingface_hub", "hf_hub_download")):  # imported by vocos, not used here
    m = types.ModuleType(name); setattr(m, attr, None); sys.modules[name] = m
import numpy as np, torch, yaml
from silma.cfm import CFM
from silma.dit import DiT
from silma.utils import get_tokenizer
from vocos.feature_extractors import MelSpectrogramFeatures  # noqa: F401
from vocos.pretrained import Vocos

REF_TEXT = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام. "
SR, HOP = 24000, 256
dev = "mps" if torch.backends.mps.is_available() else "cpu"


def load():
    vocab, n = get_tokenizer(str(HERE / "model/vocab.txt"), "custom")
    net = DiT(dim=768, depth=18, heads=12, ff_mult=2, text_dim=512, text_mask_padding=True, conv_layers=4, pe_attn_head=None,
              attn_backend="torch", attn_mask_enabled=False, checkpoint_activations=False, text_num_embeds=n, mel_dim=100)
    model = CFM(transformer=net, mel_spec_kwargs=dict(n_fft=1024, hop_length=HOP, win_length=1024, n_mel_channels=100, target_sample_rate=SR,
                mel_spec_type="vocos"), odeint_kwargs=dict(method="euler"), vocab_char_map=vocab)
    model.load_state_dict(torch.load(HERE / "model/model.pt", map_location="cpu", weights_only=True, mmap=True)["model_state_dict"])
    voc = Vocos.from_hparams(str(HERE / "model/vocos.yaml"))
    voc.load_state_dict(torch.load(HERE / "model/vocos.bin", map_location="cpu", weights_only=True))
    return model.eval().to(dev), voc.eval().to(dev)


def clean(t):  # a sentence must end with a mark. SILMA's own code also drops the last vowel; ours keeps it, so girls hear "ahsanti"
    t = t.strip(); return t if t[-1] in ".,،؟؛:!?;" else t + ". "


def trim(w, db=40):
    on = np.flatnonzero(np.abs(w) > np.abs(w).max() * 10 ** (-db / 20)); return w[max(0, on[0] - 480):on[-1] + 1200]


def main(jobs, seeds=(1,), steps=32):
    t0 = time.time(); model, voc = load(); print(f"ready on {dev} in {time.time() - t0:.0f}s", flush=True)
    with wave.open(str(HERE / "ref/voice.wav")) as f: ref = torch.from_numpy(np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768)[None]
    ref = ref * max(1.0, 0.1 / ref.pow(2).mean().sqrt().item()); ref = ref.to(dev); n = ref.shape[-1] // HOP
    for name, text in jobs.items():
        text = clean(text); marks = len(re.findall("[\u064B-\u0652]", text)) / len(text)
        speed = (1.3 if marks > .2 else 1.0) / (1.3 if len(text) < 25 else 1.0)
        for seed in seeds:
            if (HERE / f"out/{name}.{seed}.wav").exists(): continue  # so a stopped run can go on
            t = time.time()
            with torch.inference_mode():
                mel, _ = model.sample(cond=ref, text=[REF_TEXT + text], duration=n + int(n / len(REF_TEXT) * len(text) / speed), steps=steps, cfg_strength=2.0, sway_sampling_coef=-1, seed=seed)
                w = voc.decode(mel[:, n:].float().permute(0, 2, 1)).squeeze().cpu().numpy()
            w = trim(w); w = w / max(1e-6, np.abs(w).max()) * .89
            with wave.open(str(HERE / f"out/{name}.{seed}.wav"), "wb") as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((w * 32767).astype(np.int16).tobytes())
            print(f"{name}.{seed} {len(w) / SR:.2f}s sound, {time.time() - t:.1f}s work", flush=True)


if __name__ == "__main__":
    a = json.loads(sys.argv[1] if sys.argv[1][0] == "{" else (HERE / sys.argv[1]).read_text()); main(a["jobs"], a.get("seeds", (1,)), a.get("steps", 32))
