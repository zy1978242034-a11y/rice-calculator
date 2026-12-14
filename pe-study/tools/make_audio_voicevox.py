"""用 VOICEVOX（青山龍星 ノーマル）生成日语音频。可中断续跑：已存在的文件会跳过。
用法：python3 tools/make_audio_voicevox.py <onnxruntime.so> <15.vvm> <open_jtalk 词典目录> [秒数上限]
文件名与 make_audio.py 相同，输出到 audio_vv/，全部完成后替换 audio/。
"""
import os, subprocess, sys, tempfile, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_audio as base
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

STYLE = 13  # 青山龍星 ノーマル
ort_path, vvm, dic = sys.argv[1:4]
limit = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio_vv')

def jobs():
    book = json.load(open(os.path.join(ROOT, 'book.json'), encoding='utf-8'))
    out, index = [], {}
    for c in book['chap']:
        for s in c['sections']:
            for i, it in enumerate(s['items']):
                if it[0] != 'pair': continue
                key = f"s{s['page']}_{i}"; ss = base.sentences(it[2]); index[key] = len(ss)
                out += [(f's/{key}_{k}.m4a', t) for k, t in enumerate(ss)]
    for t in book['terms']:
        out.append((f't/{t[0]}.m4a', t[4].split('／')[0]))
        out.append((f't/{t[0]}e.m4a', base.clean(t[8])))
    for n, (_, j) in enumerate(book['weeks']):
        out.append((f'w/{n}.m4a', base.clean(j.split('：', 1)[-1])))
    return out, index

def main():
    t0 = time.time()
    js, index = jobs()
    for d in ('s', 't', 'w'): os.makedirs(os.path.join(OUT, d), exist_ok=True)
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    todo = [j for j in js if not os.path.exists(os.path.join(OUT, j[0]))]
    print(f'{len(js)-len(todo)}/{len(js)} done before', flush=True)
    if not todo: print('ALL DONE'); return
    syn = Synthesizer(Onnxruntime.load_once(filename=ort_path), OpenJtalk(dic), cpu_num_threads=2)
    with VoiceModelFile.open(vvm) as m: syn.load_voice_model(m)
    n = 0
    for rel, text in todo:
        if time.time() - t0 > limit: break
        path = os.path.join(OUT, rel)
        wav = syn.tts(text, STYLE)
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            f.write(wav); f.flush()
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f.name, '-ac', '1', '-c:a', 'aac',
                            '-b:a', '32k', '-movflags', '+faststart', path + '.tmp.m4a'], check=True)
        os.replace(path + '.tmp.m4a', path); n += 1
    left = len(todo) - n
    print(f'made {n}, left {left}', flush=True)
    if left == 0: print('ALL DONE')

if __name__ == '__main__':
    main()
