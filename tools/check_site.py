"""全站检查：确认每个 App 引用的文件都在，发布后不会出现缺音频、离线缓存装不上的情况。

用法（在仓库根目录）：python3 tools/check_site.py
只读，不改任何文件。发现问题时列出并以非零状态退出。
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
problems = []


def bad(msg):
    problems.append(msg)


def exists(app, rel):
    p = ROOT / app / rel
    if not p.is_file():
        bad(f"{app}: 缺少 {rel}")
        return False
    return True


# 1. 所有 JSON 都能解析
for p in ROOT.rglob("*.json"):
    if ".git" in p.parts or "node_modules" in p.parts:
        continue
    try:
        json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        bad(f"{p.relative_to(ROOT)}: JSON 解析失败 {e}")

# 2. 各 service worker 预缓存的文件都存在（缺一个，离线缓存就整体装不上）
LIST = re.compile(r"(?:FILES|CORE|addAll)\s*[=(]\s*\[([^\]]*)\]")
for sw in sorted(ROOT.glob("**/sw.js")):
    if ".git" in sw.parts:
        continue
    app = sw.parent.relative_to(ROOT).as_posix() or "."
    for block in LIST.findall(sw.read_text(encoding="utf-8")):
        for item in re.findall(r"['\"]([^'\"]+)['\"]", block):
            rel = item.split("?")[0].removeprefix("./")
            if rel and not rel.endswith("/"):
                exists(app, rel)

# 3. 晶圆研习：段落、词条、周计划音频
book = json.loads((ROOT / "pe-study/book.json").read_text(encoding="utf-8"))
aud = json.loads((ROOT / "pe-study/audio/index.json").read_text(encoding="utf-8"))
for key, n in aud.items():
    for k in range(n):
        exists("pe-study", f"audio/s/{key}_{k}.m4a")
for term in book["terms"]:
    exists("pe-study", f"audio/t/{term[0]}.m4a")
    exists("pe-study", f"audio/t/{term[0]}e.m4a")
for i in range(len(book["weeks"])):
    exists("pe-study", f"audio/w/{i}.m4a")

# 4. 影子跟读：book.json 里出现的每段音频
def walk(x):
    if isinstance(x, str):
        if x.endswith(".m4a"):
            yield x
    elif isinstance(x, dict):
        for v in x.values():
            yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)

shadow = json.loads((ROOT / "shadowing/book.json").read_text(encoding="utf-8"))
shadow_refs = set(walk(shadow))
for rel in sorted(shadow_refs):
    exists("shadowing", "audio/" + rel)

# 5. 日语研习室：每句录音所在的文件存在、字节范围不越界；书里要录的句子都有录音；引用的条目都存在
js = ROOT / "japanese-study"
sys.path.insert(0, str(js / "tools"))
import clips as jclips
jbook = json.loads((js / "data/book.json").read_text(encoding="utf-8"))
jvoice = json.loads((js / "data/voice.json").read_text(encoding="utf-8"))
json.loads((js / "data/ruby.json").read_text(encoding="utf-8"))
sizes = {}
for text, (chunk, start, end) in jvoice["i"].items():
    rel = f"charon/{chunk}.bin" if isinstance(chunk, int) else f"voice/{chunk}.bin"
    if rel not in sizes:
        sizes[rel] = (js / rel).stat().st_size if exists("japanese-study", rel) else None
    if sizes[rel] is not None and not (0 <= start < end <= sizes[rel]):
        bad(f"japanese-study: 「{text}」的音频范围超出 {rel}")
    if not isinstance(chunk, int) and chunk not in jvoice["v"]:
        bad(f"japanese-study: voice/{chunk}.bin 没有版本号")
jneed = [c[1] for c in jclips.clips(jbook)]
jmiss = [k for k in jneed if k not in jvoice["i"]]
if jmiss:
    print(f"提示：日语研习室还有 {len(jmiss)} 句没有录音，例如「{jmiss[0]}」。")
jids = {e["id"] for x in jbook["units"].values() for e in x.get("es", [])}
jrefs = [z[2] for z in jbook["zh"]] + list(jbook["old"].values()) + [i for k in jbook["kana"] for i in k[3]]
jrefs += [q[5] for u, x in jbook["units"].items() if u[0] != "X" for q in x.get("q", []) if q[5]] + [m[1] for x in jbook["units"].values() for m in x.get("merged", [])]
for i in jrefs:
    if i not in jids and i not in jbook["units"]:
        bad(f"japanese-study: 引用了不存在的条目 {i}")

# 6. PE 学习库：每页原图、裁切引用、第四类句子音频、复用的术语音频
lib = ROOT / "pe-library"
lib_pages = 0
for b in ("b1", "b2", "b3"):
    for p in json.loads((lib / f"data/{b}.json").read_text(encoding="utf-8"))["pages"]:
        lib_pages += 1
        exists("pe-library", f"img/{b}/p{p['n']}.webp")
pe4 = json.loads((lib / "data/pe4.json").read_text(encoding="utf-8"))
for ch in pe4["chaps"]:
        for sec in ch["sections"]:
            for i, it in enumerate(sec["items"]):
                if it[0] == "pair":
                    for k in range(aud.get(f"s{sec['page']}_{i}", 0)):
                        exists("pe-study", f"audio/s/s{sec['page']}_{i}_{k}.m4a")
                if it[0] == "img":
                    exists("pe-study", it[1])
course = json.loads((lib / "data/course.json").read_text(encoding="utf-8"))
book_pages = {b: {p["n"] for p in json.loads((lib / f"data/{b}.json").read_text(encoding="utf-8"))["pages"]} for b in ("b1", "b2", "b3")}
pe_secs = {(c["id"], s["page"]) for c in pe4["chaps"] for s in c["sections"]}
course_n = 0
for u in course["units"]:
    for l in u["lessons"]:
        for it in l["items"]:
            course_n += 1
            if it["s"] in book_pages and it["n"] not in book_pages[it["s"]]:
                bad(f"pe-library: 学习路线引用了不存在的页 {it['s']} p{it['n']}")
            if it["s"] == "pe" and (it["c"], it["n"]) not in pe_secs:
                bad(f"pe-library: 学习路线引用了不存在的晶圆研习节 {it['c']} {it['n']}")
lib_terms = json.loads((lib / "data/terms.json").read_text(encoding="utf-8"))["terms"]
have = set(json.loads((lib / "audio/index.json").read_text(encoding="utf-8")))
for t in lib_terms:
    if t["a"].startswith("../pe-study/"):
        exists("pe-study", t["a"][len("../pe-study/"):])
    elif t["a"][len("audio/"):] in have:
        exists("pe-library", t["a"])
print(f"PE 学习库 {lib_pages} 页、学习路线 {course_n} 项、{len(lib_terms)} 个术语已核对（{sum(1 for t in lib_terms if t['a'].startswith('../') or t['a'][6:] in have)} 个有录音）。")
# 7. 职场口语：每句录音任务与教材一致；已登记的录音文件都在
sp = ROOT / "speak"
sbook = json.loads((sp / "data/book.json").read_text(encoding="utf-8"))
sjobs = {j[0] for j in json.loads((sp / "tools/jobs.json").read_text(encoding="utf-8"))}
for u in sbook["units"]:
    for i in range(len(u["ph"])):
        for lv in (1, 2, 3):
            if f"{u['id']}/p{i}_{lv}.m4a" not in sjobs:
                bad(f"speak: 缺少录音任务 {u['id']} p{i}_{lv}")
    for i in range(len(u["dlg"])):
        if f"{u['id']}/d{i}.m4a" not in sjobs:
            bad(f"speak: 缺少录音任务 {u['id']} d{i}")
for rel in json.loads((sp / "audio/index.json").read_text(encoding="utf-8")):
    exists("speak", "audio/" + rel)
print(f"职场口语 {len(sbook['units'])} 课、{len(sjobs)} 条录音任务已核对。")
print(f"晶圆研习 {sum(aud.values()) + 2 * len(book['terms']) + len(book['weeks'])} 段、影子跟读 {len(shadow_refs)} 段、"
      f"日语研习室 {len(jids)} 条、{len(jvoice['i'])} 句录音 / {len(sizes)} 个文件已核对。")
# 日常口语表达大全：每个单元都有录音文件，时间点有效；课、条目、页码、练习引用的内容都存在
kd = ROOT / "kaiwa/data"
ks, kdict, kg, kau = (json.loads((kd / f"{n}.json").read_text(encoding="utf-8")) for n in ("scenes", "dict", "guide", "audio"))
kids = {e["id"] for e in kdict["entries"]}
sids = {s["id"] for s in ks["scenes"]}
want = {f"s{i}" for i in sids} | {f"t{i}" for i in sids} | {f"l{l['id']}" for l in ks["long"]} | {f"p{e['p']}" for e in kg["ph"]} | {"prv", "w"} | {f"e{i}" for i in kids}
if not want <= set(kau):
    bad(f"kaiwa: 时间表缺少 {sorted(want - set(kau))[:5]}")
for u, m in kau.items():
    exists("kaiwa", f"audio/{u}.m4a")
    last = 0
    for k, v in m.items():
        if not last <= v[0] < v[1]:
            bad(f"kaiwa: {u} {k} 的时间点无效")
        last = v[1]
for s in ks["scenes"]:
    need = {f"d{i}" for i in range(len(s["lines"]))} | {f"c{i}" for i in range(len(s["cmp"]))} | {"f", "a"} | {f"r{i}" for i in range(len(s["re"]))}
    if need - set(kau.get(f"s{s['id']}", {})) or {f"x{i}" for i in range(12)} - set(kau.get(f"t{s['id']}", {})):
        bad(f"kaiwa: 第 {s['id']} 课有句子没有录音")
    for i in s["rel"]:
        if i not in kids:
            bad(f"kaiwa: 第 {s['id']} 课关联了不存在的条目 {i}")
for l in ks["long"]:
    if len(kau.get(f"l{l['id']}", {})) != len(l["lines"]):
        bad(f"kaiwa: 长对话 {l['id']} 有句子没有录音")
for c in ks["chapters"]:
    for card in [f[3] for f in c["fill"]] + [b[0] for b in c["back"]]:
        u, k = card.split("|")
        if k not in kau.get(u, {}):
            bad(f"kaiwa: 第 {c['n']} 篇练习引用了没有录音的 {card}")
for i in {i for _, a in kg["use"] for i in a} | {i for o in kg["ov"] for b in o["b"] if b[0] == "ls" for i in b[1]}:
    if i not in sids:
        bad(f"kaiwa: 引用了不存在的课 {i}")
print(f"日常口语 {len(sids)} 课、{len(ks['long'])} 段长对话、语音篇 {len(kg['ph'])} 页、{len(kids)} 条目、{sum(map(len, kau.values()))} 句录音已核对。")

bd = ROOT / "bunpo/data"
bk, bau = (json.loads((bd / f"{n}.json").read_text(encoding="utf-8")) for n in ("book", "audio"))
bids = {e["id"] for e in bk["entries"]}
units = {f"e{i}" for i in bids} | {f"r{r['id']}" for r in bk["read"]} | {f"p{x['id']}" for x in bk["ex"]} | {f"s{i}" for i in range(len(bk["styles"]))}
if units != set(bau):
    bad(f"bunpo: 时间表与内容不一致 {sorted(units ^ set(bau))[:5]}")
for u, m in bau.items():
    exists("bunpo", f"audio/{u}.m4a")
    last = 0
    for k, v in m.items():
        if not last <= v[0] < v[1]:
            bad(f"bunpo: {u} {k} 的时间点无效")
        last = v[1]
refs = [(e["id"], i) for e in bk["entries"] for i in e["rel"]] + [(r["id"], i) for r in bk["read"] for i in r["ids"]] + [("索引", i) for _, i in bk["index"]] + [(f[0], x[2]) for f in bk["forms"] for x in f[1]]
for a, i in refs:
    if i not in bids:
        bad(f"bunpo: {a} 关联了不存在的条目 {i}")
print(f"语法大全 {len(bids)} 条、{len(bk['read'])} 篇短文、{len(bk['ex'])} 组练习、{sum(map(len, bau.values()))} 句录音已核对。")

if problems:
    print(f"发现 {len(problems)} 个问题：")
    print("\n".join(problems[:200]))
    sys.exit(1)
print("全部通过。")
