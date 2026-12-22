"""用 VOICEVOX CORE 生成录音（可中断续跑，只录有改动的单元），分两步：
  1) python3 kaiwa/tools/make_audio.py synth <wav 缓存目录> <onnxruntime 库> <vvm 目录> <open_jtalk 词典> [分片号 分片总数]
  2) python3 kaiwa/tools/make_audio.py pack  <wav 缓存目录>        需要 numpy、pyopenjtalk、ffmpeg
每个单元合成一个 m4a（kaiwa/audio/*.m4a），句子之间留空；data/audio.json 记录每句的起止秒数，书上没有注音的句子另附注音。
made.json 记录每个单元录的是什么文字，没变的单元不会重录；重录过的单元在 scenes.json 的 rev 里加一，手机上的旧录音随之作废。
音声：青山龍星、冥鳴ひまり、玄野武宏。
"""
import hashlib, json, os, subprocess, sys, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import clips
ROOT = clips.HERE.parent; mode, CACHE = sys.argv[1], Path(sys.argv[2]); SR = 24000; OUT = ROOT / 'audio'
key = lambda t, v: hashlib.sha1(f'{v}|{t}'.encode()).hexdigest()[:20]
U = [(u, [(k, [(clips.say(u, p), v) for p, v in ps]) for k, ps in c], c) for u, c in [*clips.units(), *clips.dict_units()] if c]
sig = lambda c: hashlib.sha1(json.dumps(c, ensure_ascii=False).encode()).hexdigest()[:12]
MADE = clips.HERE / 'made.json'; made = json.loads(MADE.read_text()) if MADE.exists() else {}
fresh = lambda u, c: made.get(u) == sig(c) and (OUT / f'{u}.m4a').exists()

if mode == 'synth':
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    ort, vdir, dic = sys.argv[3:6]; me, of = (int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 else (0, 1)
    CACHE.mkdir(parents=True, exist_ok=True)
    jobs = list(dict.fromkeys(p for u, c, _ in U if not fresh(u, c) for _, ps in c for p in ps))
    jobs = [j for i, j in enumerate(jobs) if i % of == me and not (CACHE / (key(*j) + '.wav')).exists()]
    syn = Synthesizer(Onnxruntime.load_once(filename=ort), OpenJtalk(dic), cpu_num_threads=1); need = {v for _, v in jobs}
    for f in sorted(os.listdir(vdir)):
        if f.endswith('.vvm'):
            with VoiceModelFile.open(os.path.join(vdir, f)) as m:
                if {s.id for c in m.metas for s in c.styles} & need: syn.load_voice_model(m)
    print(me, len(jobs), '条待生成', flush=True)
    for n, (t, v) in enumerate(jobs):
        q = syn.create_audio_query_from_kana(t[1:], v) if t[0] == '@' else syn.create_audio_query(t, v)
        (CACHE / f'tmp{me}').write_bytes(syn.synthesis(q, v)); os.replace(CACHE / f'tmp{me}', CACHE / (key(t, v) + '.wav'))
        if n % 100 == 0: print(me, n, flush=True)
    print(me, '完成', flush=True)
else:
    import numpy as np
    from ruby import ruby
    G = clips._load('guide'); PH = {f"p{e['p']}": e for e in G['ph']}; OVD = {'o' + o['id']: o for o in G['ov']}
    def note(u, k, raw):
        """书上没有注音的语音篇、总论、反查表，按录音的读法标注"""
        if u[0] not in 'po' or raw[0][0][0] == '@': return ''
        if u == 'prv': r = G['rv'][int(k[1:])][2]
        elif u[0] == 'p': r = PH[u]['h'][1] if k == 'h' else PH[u]['r'][int(k[1:])][1]
        else: b, i, c = map(int, k[1:].split('-')); r = OVD[u]['b'][b][1][i][c]
        o, pos = r, 0
        if '检查' in r: return ''
        for p, _ in raw:
            i = r.find(p, pos)
            if '[' in p or i < 0: continue
            z = ruby(p, clips.say(u, p)); r = r[:i] + z + r[i + len(p):]; pos = i + len(z)
        return r if r != o else ''
    def load(t, v):
        with wave.open(str(CACHE / (key(t, v) + '.wav'))) as w:
            assert w.getframerate() == SR and w.getnchannels() == 1
            a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        on = np.where(np.abs(a) > 0.004)[0]; assert len(on) and len(a) > SR * .12, (t, v)
        a = a[max(0, on[0] - 1200): on[-1] + 2400]            # 去掉首尾空白，各留 50/100 毫秒
        a = a * (0.2 / np.sqrt(np.convolve(a * a, np.ones(2400) / 2400, 'same')).max())      # 各声音调到同样响度
        return np.tanh(a * 1.05) if np.abs(a).max() > .95 else a
    A = ROOT / 'data/audio.json'; idx = json.loads(A.read_text(encoding='utf-8')); P = ROOT / 'data/scenes.json'; B = json.loads(P.read_text(encoding='utf-8')); rev = B.get('rev', {})
    gap = lambda s: np.zeros(int(SR * s), np.float32); OUT.mkdir(exist_ok=True); new = 0
    for u, c, raw in U:
        if fresh(u, c):
            if u[0] != 'e': idx[u] = {k: v[:2] + ([r] if (r := note(u, k, ps)) else []) for (k, v), (_, ps) in zip(idx[u].items(), raw, strict=True)}
            continue
        seq, t, m = [gap(.15)], .15, {}
        for (k, ps), (_, rp) in zip(c, raw, strict=True):
            s0 = t
            for i, (x, v) in enumerate(ps):
                if i: seq.append(gap(.4)); t += .4
                a = load(x, v); seq.append(a); t += len(a) / SR
            m[k] = [round(s0, 2), round(t, 2)]; r = note(u, k, rp)
            if r: m[k].append(r)
            seq.append(gap(.6)); t += .6
        pcm = (np.concatenate(seq) * 32767).clip(-32767, 32767).astype(np.int16).tobytes(); tmp = OUT / (u + '.tmp.m4a')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', str(tmp)], input=pcm, check=True)
        if (OUT / (u + '.m4a')).exists(): rev[u] = rev.get(u, 1) + 1
        os.replace(tmp, OUT / (u + '.m4a')); idx[u] = m; made[u] = sig(c); new += 1
    names = {u for u, _, _ in U}; idx = {u: idx[u] for u, _, _ in U}
    for f in OUT.glob('*.m4a'):
        if f.stem not in names: f.unlink(); print('删除不再使用的', f.name)
    B['size'] = {k: round(sum(f.stat().st_size for f in OUT.glob('*.m4a') if f.stem[0] in g) / 1e6) for k, g in (('s', 's'), ('t', 't'), ('l', 'l'), ('p', 'pow'), ('e', 'e'))}; B['rev'] = rev
    P.write_text(json.dumps(B, ensure_ascii=False, separators=(',', ':')), encoding='utf-8'); A.write_text(json.dumps(idx, ensure_ascii=False, separators=(',', ':')), encoding='utf-8'); MADE.write_text(json.dumps({u: made[u] for u in idx}, separators=(',', ':')))
    print('新录', new, '个，共', len(idx), '个音频', sum(map(len, idx.values())), '句，', round(sum(max(v[1] for v in m.values()) for m in idx.values()) / 60), '分钟', B['size'])
