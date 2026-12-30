"""Thu lời thoại tiếng Việt bằng Piper vi_VN-vais1000 qua sherpa-onnx (cần: pip install "sherpa-onnx<1.13" numpy, và ffmpeg có rubberband; trên Windows đặt PYTHONUTF8=1).
  python vi.py <thư mục mô hình> [câu ...]    không ghi câu nào thì thu hết"""
import json, subprocess, sys
from pathlib import Path
import numpy as np, sherpa_onnx as so
here = Path(__file__).resolve().parent; spec = json.loads((here / 'vi.json').read_text('utf8')); out = here / spec['out']; out.mkdir(parents=True, exist_ok=True)
d = Path(sys.argv[1]); vits = so.OfflineTtsVitsModelConfig(model=str(next(d.glob('*.onnx'))), tokens=str(d / 'tokens.txt'), data_dir=str(d / 'espeak-ng-data'), noise_scale=.75, noise_scale_w=.9)
tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=vits, num_threads=4)))
FX = {'none': 'anull', 'room': 'acompressor=threshold=-20dB:ratio=2.5:makeup=2,aecho=0.9:0.35:31|53:0.13|0.08', 'radio': 'highpass=f=300,lowpass=f=3800,acompressor=threshold=-22dB:ratio=3:makeup=3,equalizer=f=1900:t=q:w=1:g=3'}
for k in sys.argv[2:] or spec['lines']:
    l = spec['lines'][k]; c = spec['cast'][l['who']]; o = tts.generate(l.get('say', l['text']), sid=0, speed=c['speed']); a = np.array(o.samples, np.float32)
    on = np.flatnonzero(np.abs(a) > .012); a = a[max(0, on[0] - 300):on[-1] + 1800]; a[-900:] *= np.linspace(1, 0, 900)
    af = f"rubberband=pitch={2 ** (c['pitch'] / 12):.4f}:formant=shifted:pitchq=quality,highpass=f=70,{FX[c['fx']]},loudnorm=I=-17:TP=-2:LRA=9,apad=pad_dur=0.05"
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(o.sample_rate), '-ac', '1', '-i', '-', '-af', af, '-ar', '24000', '-b:a', '96k', str(out / f'{k}.mp3')], input=a.tobytes(), check=True)
    print(k, f'{len(a) / o.sample_rate:.2f}s', l['text'])
