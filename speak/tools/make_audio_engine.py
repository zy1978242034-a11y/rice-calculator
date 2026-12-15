"""职场口语：用 VOICEVOX 软件（ENGINE）生成录音，适用于 Windows/Mac 上装了 VOICEVOX 应用的电脑。
用法：先打开 VOICEVOX 应用（保持开着），再运行
    python make_audio_engine.py jobs.json 输出文件夹
不需要安装任何 Python 包。生成 WAV，可中断后重跑续做。
音声：13 = 青山龍星，11 = 玄野武宏，14 = 冥鳴ひまり。
"""
import json, os, sys, time, urllib.parse, urllib.request

API = 'http://127.0.0.1:50021'
jobs_path, out_dir = sys.argv[1], sys.argv[2]
jobs = json.load(open(jobs_path, encoding='utf-8'))


def post(path, params, body=None):
    url = API + path + '?' + urllib.parse.urlencode(params)
    data = body if body is not None else b''
    req = urllib.request.Request(url, data=data, method='POST', headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


try:
    urllib.request.urlopen(API + '/version', timeout=5).read()
except Exception:
    sys.exit('连不上 VOICEVOX：请先打开 VOICEVOX 应用，等它完全启动后再运行。')

todo = [j for j in jobs if not os.path.exists(os.path.join(out_dir, j[0].replace('.m4a', '.wav')))]
print(len(todo), '条待生成', flush=True)
t0 = time.time()
for n, (rel, text, style) in enumerate(todo, 1):
    out = os.path.join(out_dir, rel.replace('.m4a', '.wav'))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    try:
        q = json.loads(post('/audio_query', {'text': text, 'speaker': style}))
        q['speedScale'] = 0.95
        wav = post('/synthesis', {'speaker': style}, json.dumps(q).encode('utf-8'))
    except Exception as e:
        print('跳过', rel, e, flush=True)
        continue
    with open(out + '.tmp', 'wb') as f:
        f.write(wav)
    os.replace(out + '.tmp', out)
    if n % 25 == 0:
        print(f'{n}/{len(todo)}  已用 {int(time.time() - t0)} 秒', flush=True)
print('全部完成', flush=True)
