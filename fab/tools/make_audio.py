"""用 VOICEVOX CORE（青山龍星）生成日语录音，可中断续跑。
  node fab/tools/audio_jobs.mjs > jobs.json
  python3 fab/tools/make_audio.py kana  jobs.json <onnxruntime 库> <15.vvm> <open_jtalk 词典>     # 只看读音，不合成
  python3 fab/tools/make_audio.py synth jobs.json <onnxruntime 库> <15.vvm> <词典> <wav 目录> [分片号 分片总数]
  python3 fab/tools/make_audio.py pack  jobs.json <wav 目录>                                       # 写入 fab/audio
读法不对的词在 READ 里更正。使用时须标明 VOICEVOX:青山龍星。
"""
import json, os, re, subprocess, sys, wave, hashlib
from pathlib import Path
READ = [(r'SiH₄', 'シラン'), (r'SiO₂', '酸化シリコン'), (r'METRO-?1', 'メトロワン'), (r'METRO-?2', 'メトロツー'), (r'SC-1', 'エスシーワン'), (r'SC-2', 'エスシーツー'), (r'1T1C', 'ワンティーワンシー'), (r'DRAM', 'ディーラム'), (r'FEOL', 'エフイーオーエル'), (r'BEOL', 'ビーイーオーエル'), (r'STI', 'エスティーアイ'), (r'ALD', 'エーエルディー'), (r'TSV', 'ティーエスブイ'), (r'HBM', 'エイチビーエム'), (r'CVD', 'シーブイディー'), (r'CMP', 'シーエムピー'), (r'MFC', 'エムエフシー'), (r'SPC', 'エスピーシー'), (r'FDC', 'エフディーシー'), (r'DOE', 'ディーオーイー'), (r'Cpk', 'シーピーケー'), (r'Cp', 'シーピー'), (r'EUV', 'イーユーブイ'), (r'MOS', 'モス'), (r'PM', 'ピーエム'), (r'RF', 'アールエフ'), (r'Vpp', 'ブイピーピー'), (r'F1', 'エフワン'), (r'F2', 'エフツー'), (r'(?<=[ 、「])O リング|^O リング', 'オーリング'), (r'\(100\)', 'イチゼロゼロ'), (r'X 線', 'エックスせん'),
        (r'±\s*3σ', 'プラスマイナスさんシグマ'), (r'(\d)\s*σ', lambda m: {'1': 'いち', '3': 'さん', '6': 'ろく'}[m[1]] + 'シグマ'), (r'σ', 'シグマ'), (r'±', 'プラスマイナス'), (r'(\d)\s*[:：]\s*(\d)\s*[:：]\s*(\d)', r'\1対\2対\3'), (r'℃', '度'), (r'(?<=[\d℃度%])\s*〜\s*(?=\d)', 'から'), (r'×', 'かける'), (r'÷', 'わる'), (r'＝', 'イコール'), (r'何 %', '何パーセント'), (r'%', 'パーセント'), (r'\bnm\b', 'ナノメートル'), (r'µm', 'マイクロメートル'), (r'\bmm\b', 'ミリ'), (r'\bV\b', 'ボルト'), (r'W(?![a-z])', 'ワット'),
        (r'純水', 'じゅんすい'), (r'前工程', 'まえこうてい'), (r'後工程', 'あとこうてい'), (r'並べて', 'ならべて'), (r'行や列', 'ぎょうやれつ'), (r'砥粒', 'とりゅう'), (r'露光量', 'ろこうりょう'), (r'(?<!四)角(?=[をの])', 'かど'), (r'他の', 'ほかの'), (r'しきい値', 'しきいち'), (r'(?<![数定示準答ち])値', 'あたい'), (r'(?<![A-Za-z])A(?![A-Za-z])', 'エー'),
        (r'熱電対', 'ねつでんつい'), (r'大気圧', 'たいきあつ'), (r'大気', 'たいき'), (r'反り', 'そり'), (r'端(?!子)', 'はし'), (r'側壁', 'そくへき'), (r'溝', 'みぞ'), (r'下地', 'したじ'), (r'細い', 'ほそい'), (r'細く', 'ほそく'), (r'開け', 'あけ'), (r'開く', 'ひらく'), (r'開き', 'ひらき'), (r'開いて', 'ひらいて'), (r'慣らし', 'ならし'), (r'工程能力', 'こうていのうりょく'), (r'空洞', 'くうどう'), (r'切り分け', 'きりわけ'), (r'号機', 'ごうき'), (r'一日', 'いちにち'), (r'浅い', 'あさい'), (r'替え時', 'かえどき'), (r'三日前', 'みっかまえ'), (r'上から', 'うえから'), (r'注入量', 'ちゅうにゅうりょう'), (r'抜き取り', 'ぬきとり'), (r'一層', 'いっそう'), (r'何層', 'なんそう'), (r'縦', 'たて'), (r'[「」]', '')]
def spoken(t):
    for a, b in READ: t = re.sub(a, b, t)
    return re.sub(r'\s+', '', t) if not re.search(r'[A-Za-z]{2}', t) else t
key = lambda t: hashlib.sha1(spoken(t).encode()).hexdigest()[:20]
if __name__ == '__main__':
    mode, J = sys.argv[1], json.loads(Path(sys.argv[2]).read_text(encoding='utf-8')); V = 13
    if mode in ('kana', 'synth'):
        from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
        syn = Synthesizer(Onnxruntime.load_once(filename=sys.argv[3]), OpenJtalk(sys.argv[5]), cpu_num_threads=1)
        with VoiceModelFile.open(sys.argv[4]) as m: syn.load_voice_model(m)
    if mode == 'kana':
        for j in J:
            q = syn.create_audio_query(spoken(j['t']), V); k = ''.join(m.text for a in q.accent_phrases for m in a.moras)
            print(json.dumps({'t': j['t'], 'k': k, 'r': j.get('r')}, ensure_ascii=False))
    elif mode == 'synth':
        W = Path(sys.argv[6]); W.mkdir(parents=True, exist_ok=True); me, of = (int(sys.argv[7]), int(sys.argv[8])) if len(sys.argv) > 8 else (0, 1)
        todo = [t for i, t in enumerate(sorted({j['t'] for j in J}, key=lambda t: (len(t), t))) if i % of == me and not (W / (key(t) + '.wav')).exists()]; print(me, len(todo), '条待生成', flush=True)
        for n, t in enumerate(todo):
            q = syn.create_audio_query(spoken(t), V); q.speed_scale = 1.0; w = syn.synthesis(q, V); p = W / f'tmp{me}'; p.write_bytes(w); os.replace(p, W / (key(t) + '.wav'))
            if n % 40 == 0: print(me, n, flush=True)
        print(me, '完成', flush=True)
    else:
        import numpy as np
        W, O = Path(sys.argv[3]), Path(__file__).resolve().parent.parent / 'audio'; O.mkdir(exist_ok=True); ids = []; sec = 0
        for j in J:
            with wave.open(str(W / (key(j['t']) + '.wav'))) as w: sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
            on = np.where(np.abs(a) > .004)[0]; assert len(on) and len(a) > sr * .15, j; a = a[max(0, on[0] - 1200): on[-1] + 3000]
            a = a * (.2 / np.sqrt(np.convolve(a * a, np.ones(2400) / 2400, 'same')).max()); a = np.tanh(a * 1.05) if np.abs(a).max() > .95 else a; sec += len(a) / sr
            f = O / (j['id'] + '.m4a'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', str(f)], input=(a * 32767).clip(-32767, 32767).astype(np.int16).tobytes(), check=True); ids.append(j['id'])
        for p in O.glob('*.m4a'):
            if p.stem not in ids: p.unlink()
        (O / 'index.json').write_text(json.dumps(sorted(ids)), encoding='utf-8'); print(len(ids), '条', round(sec / 60, 1), '分钟', round(sum(p.stat().st_size for p in O.glob('*.m4a')) / 1e6, 1), 'MB')
