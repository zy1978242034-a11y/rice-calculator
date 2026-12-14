"""影子跟读：用 VOICEVOX 生成音频（可中断续跑）。
用法：python3 tools/make_audio.py tools/jobs.json <onnxruntime.so> <vvm目录> <open_jtalk词典>
jobs.json 每项 [相对路径, 朗读文本, 声音style]；13=青山龍星 14=冥鳴ひまり 11=玄野武宏
"""
import json, os, subprocess, sys, tempfile
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
jobs_path, ort, vdir, dic = sys.argv[1:5]
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'audio')
jobs = [j for j in json.load(open(jobs_path)) if not os.path.exists(os.path.join(ROOT, j[0]))]
print(len(jobs), 'to make', flush=True)
syn = Synthesizer(Onnxruntime.load_once(filename=ort), OpenJtalk(dic), cpu_num_threads=2)
for v in ('15', '1', '4'):
    with VoiceModelFile.open(os.path.join(vdir, v + '.vvm')) as m: syn.load_voice_model(m)
for n, (rel, text, style) in enumerate(jobs):
    out = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(out), exist_ok=True)
    try:
        q = syn.create_audio_query(text, style); q.speed_scale = 0.95
        wav = syn.synthesis(q, style)
    except Exception as e:
        print('SKIP', rel, text, e, flush=True); continue
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        f.write(wav); f.flush()
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f.name, '-af', 'volume=6dB,alimiter=limit=0.95',
                        '-ac', '1', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', out + '.tmp.m4a'], check=True)
    os.replace(out + '.tmp.m4a', out)
    if n % 100 == 0: print(n, flush=True)
print('ALL DONE', flush=True)
