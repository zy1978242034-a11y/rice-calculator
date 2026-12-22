"""用 VOICEVOX CORE 补录原有 Charon 录音里没有的句子（可中断续跑），分两步：
  1) python3 japanese-study/tools/make_audio.py synth <wav 缓存目录> <onnxruntime 库> <vvm 目录> <open_jtalk 词典> [分片号 分片总数]
  2) python3 japanese-study/tools/make_audio.py pack  <wav 缓存目录>
data/book.json 由 extract.py 和 build.py 生成。每课、每个名词的录音拼成一个 voice/*.bin（mp3 首尾相接），data/voice.json 的 i 记录 {句子: [文件, 起, 止]}（文件是数字时指 charon/ 里的旧录音），v 是各文件的版本号。
还没合成的句子会跳过，App 里会提示没有录音；补完后重跑 pack 即可。LEVEL=.235 与旧录音响度一致。
音声：例句、答案、对话 A 用青山龍星；对话 B 按课轮流用冥鳴ひまり、玄野武宏。单词按书上的读音和音调合成。
"""
import gzip, hashlib, json, os, re, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import clips
ROOT = clips.ROOT; SR = 24000
mode, CACHE = sys.argv[1], Path(sys.argv[2])
B = json.loads((ROOT / 'data/book.json').read_text(encoding='utf-8'))
OLD = json.loads(gzip.decompress((ROOT / 'charon/book.gz').read_bytes()))['idx']
C = [c for c in clips.clips(B) if c[1] not in OLD]
key = lambda c: hashlib.sha1(f'{c[3]}|{c[4]}|{c[5]}|{clips.spoken(c[2])}'.encode()).hexdigest()[:20]

if mode == 'synth':
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    from voicevox_core import AudioQuery, AccentPhrase
    ort, vdir, dic = sys.argv[3:6]; me, of = (int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 else (0, 1)
    CACHE.mkdir(parents=True, exist_ok=True)
    oj = OpenJtalk(dic); syn = Synthesizer(Onnxruntime.load_once(filename=ort), oj, cpu_num_threads=1)
    for f in sorted(os.listdir(vdir)):
        with VoiceModelFile.open(os.path.join(vdir, f)) as m:
            if {s.id for c in m.metas for s in c.styles} & {13, 14, 11}: syn.load_voice_model(m)
    kata = lambda s: ''.join(chr(ord(c) + 96) if 'ぁ' <= c <= 'ゖ' else c for c in s)
    V = {c: v for v, s in {'ア': 'アカサタナハマヤラワガザダバパャァ', 'イ': 'イキシチニヒミリギジヂビピィ', 'ウ': 'ウクスツヌフムユルグズヅブプュゥヴ', 'エ': 'エケセテネヘメレゲゼデベペェ', 'オ': 'オコソトノホモヨロヲゴゾドボポョォ'}.items() for c in s}
    def loose(s):
        o = ''
        for c in kata(s):
            if c == 'ー' and o: c = V.get(o[-1], '')
            if c == 'ウ' and o and V.get(o[-1]) == 'オ': c = 'オ'
            if c == 'イ' and o and V.get(o[-1]) == 'エ': c = 'エ'
            o += {'ヅ': 'ズ', 'ヂ': 'ジ'}.get(c, c)
        return o
    def word(t, kana, acc, v):
        """单词：读音、音调以书为准。"""
        want = loose(kana or clips.plain(t)); n = re.match('[⓪①-⑳]', acc or '')
        for s in (clips.plain(t), kana or '', kata(kana or '')):
            if not s: continue
            ps = oj.analyze(s)
            if loose(''.join(m.text for p in ps for m in p.moras)) == want: break
        else: ps = oj.analyze(clips.spoken(kana or t))
        if n and '＋' not in acc and '／' not in acc:
            n = '⓪①②③④⑤⑥⑦⑧⑨⑩⑪⑫'.index(n[0]); ms = [m for p in ps for m in p.moras]
            ps = [AccentPhrase(moras=ms, accent=n or len(ms), pause_mora=None, is_interrogative=False)]
        q = AudioQuery.from_accent_phrases(syn.replace_mora_data(ps, v)); q.speed_scale = .95
        return q
    import io, dataclasses
    import numpy as np
    from voicevox_core import Mora
    seen = {}
    for c in C: seen.setdefault(key(c), c)
    jobs = [(k, c) for i, (k, c) in enumerate(seen.items()) if not (CACHE / (k + '.wav')).exists()]
    # 引擎每次合成前后都要多算约一秒，所以把十几秒的句子连成一批合成，再在停顿中间切开
    batch, cur, L = [], {}, {}
    for k, c in jobs:
        g = (c[3], c[4] is not None); cur.setdefault(g, []).append((k, c)); L[g] = L.get(g, 0) + len(clips.spoken(c[2])) / 7.5 + .3
        if L[g] > 11: batch.append((g, cur.pop(g))); L[g] = 0
    batch += list(cur.items()); batch = batch[me::of]
    print(me, sum(len(x) for _, x in batch), '条', len(batch), '批待生成', flush=True)
    P = .3; GAP = Mora(text='、', vowel='pau', vowel_length=P, pitch=0.0)
    fr = lambda x, sp: round(x / sp * SR / 256)
    def dur(ps, sp):
        n = 0
        for p in ps:
            for m in p.moras: n += (fr(m.consonant_length, sp) if m.consonant_length is not None else 0) + fr(m.vowel_length, sp)
            if p.is_interrogative and p.moras[-1].pitch > 0: n += fr(.15, sp)
            if p.pause_mora: n += fr(p.pause_mora['vowel_length'] if isinstance(p.pause_mora, dict) else p.pause_mora.vowel_length, sp)
        return n
    def save(k, pcm):
        with wave.open(str(CACHE / f'tmp{me}'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        os.replace(CACHE / f'tmp{me}', CACHE / (k + '.wav'))
    pcm = lambda b: np.frombuffer(wave.open(io.BytesIO(b)).readframes(10 ** 9), np.int16)
    done = 0
    for n, ((v, w), items) in enumerate(batch):
        qs = [word(c[2], c[4], c[5], v) if w else syn.create_audio_query(clips.spoken(c[2]), v) for _, c in items]
        ps, cuts, q = [], [], qs[0]; sp = q.speed_scale; at = fr(q.pre_phoneme_length, sp)
        for i, x in enumerate(qs):
            a = list(x.accent_phrases); a[-1] = dataclasses.replace(a[-1], pause_mora=None if i == len(qs) - 1 else GAP)
            ps += a; at += dur(a, sp); cuts.append(at - fr(P, sp) // 2)
        q.accent_phrases = ps; y = pcm(syn.synthesis(q, v)); want = (at + fr(q.post_phoneme_length, sp)) * 256
        if abs(want - len(y)) > 256 * 3:
            print(me, '长度不符，逐条生成', want, len(y), flush=True)
            for (k, c), x in zip(items, [word(c[2], c[4], c[5], v) if w else syn.create_audio_query(clips.spoken(c[2]), v) for _, c in items]): save(k, pcm(syn.synthesis(x, v)))
        else:
            edge = [0] + [c * 256 for c in cuts[:-1]] + [len(y)]
            for (k, _), i, j in zip(items, edge, edge[1:]): save(k, y[i:j])
        done += len(items)
        if n % 10 == 0: print(me, done, flush=True)
    print(me, '完成', flush=True)
else:
    import numpy as np
    def mp3(c):
        with wave.open(str(CACHE / (key(c) + '.wav'))) as w:
            assert w.getframerate() == SR and w.getnchannels() == 1
            a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        on = np.where(np.abs(a) > 0.004)[0]; assert len(on) and len(a) > SR * .12, c
        a = np.concatenate([np.zeros(1200, np.float32), a[max(0, on[0] - 600): on[-1] + 1200], np.zeros(2400, np.float32)])
        a *= LEVEL / np.sqrt(np.convolve(a * a, np.ones(2400) / 2400, 'same')).max()      # 与 Charon 录音调到同样响度
        if np.abs(a).max() > .95: a = np.tanh(a * 1.05)
        r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=(a * 32767).astype(np.int16).tobytes(), capture_output=True, check=True).stdout
        assert len(r) > 500, c; return r, len(a) / SR
    LEVEL = float(os.environ.get('LEVEL', '.235'))
    out = ROOT / 'voice'; out.mkdir(exist_ok=True)
    for f in out.glob('*.bin'): f.unlink()
    have = [c for c in C if (CACHE / (key(c) + '.wav')).exists()]
    with ThreadPoolExecutor(2) as ex: data = list(ex.map(mp3, have))
    idx, files, total = {}, {}, 0
    for c in clips.clips(B):
        if c[1] in OLD: idx[c[1]] = OLD[c[1]]
    for c, (d, s) in zip(have, data):
        assert len(d) % 144 == 0, c                    # 48k、24 kHz 的一帧正好 144 字节，App 靠它算时间
        b = files.setdefault(c[0], bytearray()); idx[c[1]] = [c[0], len(b), len(b) + len(d)]; b.extend(d); total += s
    for u, b in files.items(): (out / (u + '.bin')).write_bytes(b)
    ver = {u: hashlib.sha1(b).hexdigest()[:8] for u, b in files.items()}
    (ROOT / 'data/voice.json').write_text(json.dumps({'v': ver, 'i': idx}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(files), '个文件', len(have), '/', len(C), '句新录音', round(total / 60), '分钟', round(sum(map(len, files.values())) / 1e6), 'MB；沿用旧录音', len(idx) - len(have), '句')
