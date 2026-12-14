"""为晶圆研习生成日语音频（Open JTalk，离线；现已改用 make_audio_voicevox.py，此脚本提供文本清洗与分句）。
用法：pip install pyopenjtalk-plus numpy；python3 tools/make_audio.py
输出：audio/s/<段落id>_<句序>.m4a、audio/t/<词条id>.m4a（读音）、audio/t/<词条id>e.m4a（日语释义）、
      audio/w/<周>.m4a，以及 audio/index.json（每段的句数）。
"""
import json, os, re, subprocess, sys, tempfile, wave
from multiprocessing import Pool
import numpy as np, pyopenjtalk

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')

def clean(t):
    t = re.sub(r'（[a-zA-Z][^）]*）|\[S[^\]]+\]', '', t)
    t = re.sub(r'^(表現|回答例|質問|注意点|PE|設備担当|レビュー担当)\s+', '', t)
    t = re.sub(r'^[^。：]{1,9}：', '', t)
    for a, b in [('DRAM', 'ディーラム'), ('NAND', 'ナンド'), ('HBM', 'エイチビーエム'), ('SRAM', 'エスラム')]:
        t = t.replace(a, b)
    t = re.sub(r'(\d)\s*nm', r'\1ナノメートル', t)
    return t.strip()

def sentences(t):
    return [x.strip() for x in re.split(r'(?<=[。？！])', clean(t)) if re.sub(r'[。、？！\s「」]', '', x)]

def synth(job):
    path, text = job
    if os.path.exists(path):
        return path
    x, sr = pyopenjtalk.tts(text)
    x = np.clip(x, -32768, 32767).astype('int16')
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(x.tobytes())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f.name, '-ar', '24000', '-ac', '1',
                        '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', path], check=True)
    return path

def main():
    book = json.load(open(os.path.join(ROOT, 'book.json'), encoding='utf-8'))
    for d in ('s', 't', 'w'):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    jobs, index = [], {}
    for c in book['chap']:
        for s in c['sections']:
            for i, it in enumerate(s['items']):
                if it[0] != 'pair':
                    continue
                key = f"s{s['page']}_{i}"
                ss = sentences(it[2])
                index[key] = len(ss)
                for k, t in enumerate(ss):
                    jobs.append((os.path.join(OUT, 's', f'{key}_{k}.m4a'), t))
    for t in book['terms']:
        jobs.append((os.path.join(OUT, 't', f'{t[0]}.m4a'), t[4].split('／')[0]))
        jobs.append((os.path.join(OUT, 't', f'{t[0]}e.m4a'), clean(t[8])))
    for n, (_, j) in enumerate(book['weeks']):
        jobs.append((os.path.join(OUT, 'w', f'{n}.m4a'), clean(j.split('：', 1)[-1])))
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    print(len(jobs), 'clips', flush=True)
    with Pool(2) as p:
        for n, _ in enumerate(p.imap_unordered(synth, jobs, chunksize=8)):
            if n % 300 == 0:
                print(n, flush=True)
    print('done')

if __name__ == '__main__':
    main()
