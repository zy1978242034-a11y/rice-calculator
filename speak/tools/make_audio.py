"""职场口语：用 VOICEVOX CORE 生成全部录音（可中断续跑）。在装好 VOICEVOX CORE 的电脑上运行：
  python3 speak/tools/make_audio.py speak/tools/jobs.json <onnxruntime 库文件> <vvm 目录> <open_jtalk 词典目录>
音声：13 = 青山龍星（自己的台词），11 = 玄野武宏，14 = 冥鳴ひまり（对话里的其他角色）。
生成的 m4a 写到 speak/audio/，并更新 speak/audio/index.json（App 据此判断哪些句子有录音）。
"""
import json, os, subprocess, sys, tempfile
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
jobs_path, ort, vdir, dic = sys.argv[1:5]
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'audio')
jobs = [j for j in json.load(open(jobs_path)) if not os.path.exists(os.path.join(ROOT, j[0]))]
print(len(jobs), 'to make', flush=True)
syn = Synthesizer(Onnxruntime.load_once(filename=ort), OpenJtalk(dic), cpu_num_threads=os.cpu_count() or 2)
need = {s for _, _, s in jobs}
for f in sorted(os.listdir(vdir)):
    if not f.endswith('.vvm'):
        continue
    with VoiceModelFile.open(os.path.join(vdir, f)) as m:
        styles = {st.id for c in m.metas for st in c.styles}
        if styles & need:
            syn.load_voice_model(m)
for n, (rel, text, style) in enumerate(jobs):
    out = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(out), exist_ok=True)
    try:
        q = syn.create_audio_query(text, style); q.speed_scale = 0.95
        wav = syn.synthesis(q, style)
    except Exception as e:
        print('SKIP', rel, text, e, flush=True); continue
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        f.write(wav); tmp = f.name
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-af', 'volume=6dB,alimiter=limit=0.95',
                    '-ac', '1', '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', out + '.tmp.m4a'], check=True)
    os.remove(tmp); os.replace(out + '.tmp.m4a', out)
    if n % 50 == 0: print(n, flush=True)
have = sorted(os.path.relpath(os.path.join(d, x), ROOT).replace(os.sep, '/') for d, _, fs in os.walk(ROOT) for x in fs if x.endswith('.m4a'))
json.dump(have, open(os.path.join(ROOT, 'index.json'), 'w'), ensure_ascii=False)
print('ALL DONE', len(have), flush=True)
