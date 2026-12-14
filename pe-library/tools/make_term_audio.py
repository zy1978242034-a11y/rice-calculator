"""PE 学习库：用 VOICEVOX（青山龍星，style 13）生成术语卡的日语读音（可中断续跑）。
在你自己已装好 VOICEVOX CORE 的电脑上运行（与 shadowing/tools/make_audio.py 相同的环境）：
  python3 pe-library/tools/make_term_audio.py pe-library/tools/term_jobs.json <onnxruntime 库文件> <vvm 目录> <open_jtalk 词典目录>
生成的 m4a 写到 pe-library/audio/t/，并更新 pe-library/audio/index.json（App 据此判断哪些词有录音）。
没有录音的词，App 会用手机系统语音朗读并提示。
"""
import json, os, subprocess, sys, tempfile
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
jobs_path, ort, vdir, dic = sys.argv[1:5]
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'audio')
jobs = [j for j in json.load(open(jobs_path)) if not os.path.exists(os.path.join(ROOT, j[0]))]
print(len(jobs), 'to make', flush=True)
syn = Synthesizer(Onnxruntime.load_once(filename=ort), OpenJtalk(dic), cpu_num_threads=2)
with VoiceModelFile.open(os.path.join(vdir, '15.vvm')) as m:  # 15.vvm 含青山龍星
    syn.load_voice_model(m)
for n, (rel, text, style) in enumerate(jobs):
    out = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(out), exist_ok=True)
    try:
        q = syn.create_audio_query(text, style); q.speed_scale = 0.9
        wav = syn.synthesis(q, style)
    except Exception as e:
        print('SKIP', rel, text, e, flush=True); continue
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        f.write(wav); f.flush()
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f.name, '-af', 'volume=6dB,alimiter=limit=0.95',
                        '-ac', '1', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', out + '.tmp.m4a'], check=True)
    os.replace(out + '.tmp.m4a', out)
    if n % 50 == 0: print(n, flush=True)
have = sorted(os.path.relpath(os.path.join(d, x), ROOT) for d, _, fs in os.walk(os.path.join(ROOT, 't')) for x in fs if x.endswith('.m4a'))
json.dump(have, open(os.path.join(ROOT, 'index.json'), 'w'), ensure_ascii=False)
print('ALL DONE', len(have), flush=True)
