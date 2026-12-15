"""用 VOICEVOX CORE 生成全书录音（可中断续跑），分两步：
  1) python3 bunpo/tools/make_audio.py synth <wav 缓存目录> <onnxruntime 库> <vvm 目录> <open_jtalk 词典> [分片号 分片总数]
  2) python3 bunpo/tools/make_audio.py pack  <wav 缓存目录>
每个条目、短文、练习组、语体组合成一个 m4a（bunpo/audio/*.m4a），句子之间留空；data/audio.json 记录每句的起止秒数和汉字注音。
音声：例句用青山龍星，对照句的后半和练习用冥鳴ひまり，短文由三个声音轮流读（含玄野武宏）。
"""
import hashlib, io, json, os, struct, subprocess, sys, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import clips
ROOT = Path(__file__).resolve().parent.parent
mode, CACHE = sys.argv[1], Path(sys.argv[2])
SR = 24000
def key(t, v): return hashlib.sha1(f'{v}|{t}'.encode()).hexdigest()[:20]
U = [(u, [(k, [(clips.spoken(t), v) for t, v in ps]) for k, ps in c]) for u, c in clips.units()]

if mode == 'synth':
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    ort, vdir, dic = sys.argv[3:6]; me, of = (int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 else (0, 1)
    CACHE.mkdir(parents=True, exist_ok=True)
    jobs = list(dict.fromkeys(p for _, c in U for _, ps in c for p in ps))
    jobs = [j for i, j in enumerate(jobs) if i % of == me and not (CACHE / (key(*j) + '.wav')).exists()]
    syn = Synthesizer(Onnxruntime.load_once(filename=ort), OpenJtalk(dic), cpu_num_threads=1)
    need = {v for _, v in jobs}
    for f in sorted(os.listdir(vdir)):
        if f.endswith('.vvm'):
            with VoiceModelFile.open(os.path.join(vdir, f)) as m:
                if {s.id for c in m.metas for s in c.styles} & need: syn.load_voice_model(m)
    print(me, len(jobs), '条待生成', flush=True)
    for n, (t, v) in enumerate(jobs):
        w = syn.synthesis(syn.create_audio_query(t, v), v); o = CACHE / (key(t, v) + '.wav')
        (CACHE / f'tmp{me}').write_bytes(w); os.replace(CACHE / f'tmp{me}', o)
        if n % 100 == 0: print(me, n, flush=True)
    print(me, '完成', flush=True)
else:
    import numpy as np
    from ruby import ruby                  # 注音，需要 pyopenjtalk
    def note(t):
        r = t
        for p, _ in clips.parts(t): r = r.replace(p, ruby(p, clips.spoken(p)), 1)
        return r if r != t else ''
    full = lambda u, k: clips.FULL[u, k]
    def load(t, v):
        with wave.open(str(CACHE / (key(t, v) + '.wav'))) as w:
            assert w.getframerate() == SR and w.getnchannels() == 1
            a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        on = np.where(np.abs(a) > 0.004)[0]; assert len(on) and len(a) > SR * .15, (t, v)
        a = a[max(0, on[0] - 1200): on[-1] + 2400]            # 去掉首尾空白，各留 50/100 毫秒
        fr = np.sqrt(np.convolve(a * a, np.ones(2400) / 2400, 'same')).max()      # 各声音调到同样响度
        a = a * (0.2 / fr); return np.tanh(a * 1.05) if np.abs(a).max() > .95 else a
    out = ROOT / 'audio'; out.mkdir(exist_ok=True); idx = {}; total = 0
    gap = lambda s: np.zeros(int(SR * s), np.float32)
    for u, c in U:
        seq, t, m = [gap(.15)], .15, {}
        for k, ps in c:
            s0 = t
            for i, (x, v) in enumerate(ps):
                if i: seq.append(gap(.45)); t += .45
                a = load(x, v); seq.append(a); t += len(a) / SR
            m[k] = [round(s0, 2), round(t, 2)]; r = note(full(u, k))
            if r: m[k].append(r)
            seq.append(gap(.6)); t += .6
        pcm = (np.concatenate(seq) * 32767).clip(-32767, 32767).astype(np.int16).tobytes()
        tmp = out / (u + '.tmp.m4a')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', str(tmp)], input=pcm, check=True)
        os.replace(tmp, out / (u + '.m4a')); idx[u] = m; total += t
    P = ROOT / 'data/book.json'; B = json.loads(P.read_text(encoding='utf-8'))      # 下载页显示体积
    mb = lambda f: round(sum(p.stat().st_size for p in out.glob('*.m4a') if (p.name[0] == 'e') == f) / 1e6)
    B['size'] = {'e': mb(True), 'o': mb(False)}
    P.write_text(json.dumps(B, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (ROOT / 'data/audio.json').write_text(json.dumps(idx, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(idx), '个音频，', sum(map(len, idx.values())), '句，共', round(total / 60), '分钟')
