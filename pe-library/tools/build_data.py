"""生成 pe-library 的数据文件：三本书的页块与目录、第四类（晶圆研习章节）、术语卡、术语音频任务。"""
import json, re, html, os, shutil, hashlib, unicodedata
from pathlib import Path

W = Path(__file__).resolve().parent / 'work'  # 放 PDF 解析输出的目录
APP = Path(__file__).resolve().parent.parent
PE = APP.parent / 'pe-study'
(APP / 'data').mkdir(parents=True, exist_ok=True)

BOOKS = [
    dict(id='b1', cat=1, title='从硅到一位数据', sub='半导体原理、DRAM 制造与制程工程（化学与器件原理增订版）', short='器件与 DRAM',
         parts=[
             ('开卷', [('封面与阅读指南', 1)]),
             ('01 材料与物理化学', [('从一位数据看材料尺度', 6), ('原子、离子、化学式与成键', 8), ('薄膜、摩尔与粒子数', 13), ('表面、水合、酸碱与络合', 17), ('自由能、反应速率与传质', 23), ('等离子体中的离子与自由基', 28)]),
             ('02 电路与半导体器件', [('电路、电势、电容与 RC', 29), ('能带、平衡与掺杂电中性', 36), ('漂移、扩散与 PN 结四联图', 41), ('MOS 各状态、两倍费米势与 C–V', 48), ('MOSFET 沟道、电流与夹断', 55), ('开关漏电、转移曲线与电性测试', 59)]),
             ('03 DRAM 怎样存储数据', [('存储类别、1T1C 与 MIM 电容', 64), ('从写入到电荷共享和感测', 67), ('阵列、命令与访问时序', 70), ('保持、三条漏电路径与刷新', 72), ('立体结构、访问管与系统层级', 76)]),
             ('04 晶圆制造制程', [('硅片、清洗与原始表面', 80), ('光刻与化学放大、分辨率及套刻', 83), ('热氧化的生长量与硅消耗', 87), ('CVD 速率与 ALD 表面化学', 90), ('孔内覆盖、刻蚀与形貌', 96), ('注入、活化、片电阻与 CMP', 102), ('接触、填充与制程整合', 107)]),
             ('05 PE 的现场工作', [('岗位、工艺数据和量测系统', 111), ('空间波动、SPC、能力与控制', 116), ('良率、实验设计与原因调查', 122), ('线宽、保持和接触的三个案例', 127), ('安全与日语现场交接', 134)]),
             ('06 练习、术语与参考资料', [('六周学习路线与公式速查', 137), ('四组练习及逐题解析', 140), ('闭卷案例 由截面预测电性', 148), ('随页自检的答案与回查', 150), ('材料、器件与工程术语', 162), ('公开文献与专题章节', 171)]),
         ], skip=[3, 4, 5]),
    dict(id='b2', cat=2, title='晶圆上的化学', sub='半导体制程化学入门：从原子成键到 DRAM 电容', short='制程化学',
         parts=[
             ('开卷', [('封面与阅读指南', 1)]),
             ('I 化学基础', [('01 原子、成键与晶圆', 6), ('02 溶液物种、pH 与络合', 11), ('03 氧化还原与自由能', 15), ('04 反应动力学与传质', 20), ('05 表面位点与界面', 24)]),
             ('II 界面与成膜', [('06 热氧化如何移动硅界面', 27), ('07 CVD 与成膜路线', 31), ('08 ALD 的两次表面半反应', 36), ('09 深孔里的气体移动与覆盖', 40)]),
             ('III 图形与材料去除', [('10 晶圆清洗的表面化学', 44), ('11 光刻胶如何把光变成溶解性差别', 48), ('12 湿法刻蚀怎样把固体转入溶液', 53), ('13 等离子体干刻的两种力量', 57), ('14 CMP 怎样把反应层和表面一起整平', 61)]),
             ('IV 材料、DRAM 与工程判断', [('15 掺杂、退火与接触界面', 64), ('16 DRAM 电容的材料化学', 67), ('17 量测怎样回答化学问题', 73), ('18 四份需要你下判断的工艺记录', 77)]),
             ('V 练习、术语与参考', [('A 综合练习与解答', 81), ('B 随章自检答案', 85), ('C 模型与单位速查', 89), ('D 中日英术语表', 91), ('E 参考文献与延伸阅读', 94)]),
         ], skip=[3, 4, 5]),
    dict(id='b3', cat=3, title='从电压到良率', sub='半导体器件、晶圆制程与量产工程', short='器件到良率',
         parts=[
             ('开卷', [('封面与阅读指南', 1)]),
             ('I 电学与器件物理', [('01 电荷、电势与电场', 6), ('02 电路、电容与充放电', 9), ('03 硅的载流子与 PN 结', 13), ('04 MOS 电容与 MOSFET', 17), ('05 DRAM 单元怎样读写', 22), ('06 电荷保持、漏电与失效', 26)]),
             ('II 晶圆结构与制程整合', [('07 读懂晶圆截面', 30), ('08 跟着接触孔走过五道工序', 34), ('09 跨工序的窗口与误差传播', 38), ('10 由工序量测走到产品良率', 42)]),
             ('III 设备物理与控制', [('11 真空、气体流量与抽速', 46), ('12 温度、压力与反馈控制', 50), ('13 等离子体与薄膜设备', 54), ('14 设备履历、FDC 与腔室匹配', 58)]),
             ('IV 量测、统计与异常分析', [('15 仪器的信号怎样变成数值', 62), ('16 晶圆图和分层数据怎样读', 66), ('17 SPC 控制图与工艺能力', 70), ('18 DOE 与可以验证的因果', 74), ('19 量产异常怎样查到可复核', 78)]),
             ('V 技术日语与实战案例', [('20 日语交接与会议口头问答', 82), ('21 贯穿实战与逐步解析', 86)]),
             ('附录', [('A 随章自检答案', 94), ('B 公式及单位速查', 98), ('C 中日英术语与读法', 100), ('D 参考文献与延伸阅读', 103)]),
         ], skip=[3, 4, 5]),
]


def norm(s):
    s = re.sub(r'[⺀-⿟]', lambda m: unicodedata.normalize('NFKC', m.group()), s)
    return s


def link_pages(h, book):
    # 「150 页」「p118」→ 跳页链接
    h = re.sub(r'(?<![\d.])(\d{1,3})\s?页', lambda m: f'<a data-go="{book}:{m.group(1)}">{m.group(1)} 页</a>', h)
    return h


meta = []
for b in BOOKS:
    d = json.load(open(W / f"out/{b['id']}.json"))
    npages = len(d['pages'])
    pages = {}
    for p in d['pages']:
        if p['n'] in b['skip']:
            continue
        blocks = []
        for blk in p['blocks']:
            x = dict(t=blk['t'])
            if blk.get('html'):
                x['h'] = link_pages(norm(blk['html']), b['id']) if blk['t'] in ('p', 'call', 'meta') else norm(blk['html'])
            if blk['t'] == 'img':
                x['k'] = blk['k']; x['box'] = blk['box']
                if blk.get('table'):
                    x['tb'] = norm(blk['table'])
            blocks.append(x)
        title = next((re.sub('<[^>]+>', '', x['h']) for x in blocks if x['t'] == 'h1'), '')
        pages[p['n']] = dict(n=p['n'], w=p['w'], h=p['h'], title=title, blocks=blocks)
    # 目录：每节的页范围
    flat = [(pi, si, name, start) for pi, (pt, secs) in enumerate(b['parts']) for si, (name, start) in enumerate(secs)]
    toc = []
    for i, (pi, si, name, start) in enumerate(flat):
        end = (flat[i + 1][3] - 1) if i + 1 < len(flat) else npages
        pg = [n for n in range(start, end + 1) if n in pages]
        if not toc or toc[-1]['part'] != b['parts'][pi][0]:
            toc.append(dict(part=b['parts'][pi][0], secs=[]))
        toc[-1]['secs'].append(dict(name=name, pages=pg))
    order = [n for part in toc for s in part['secs'] for n in s['pages']]
    json.dump(dict(id=b['id'], pages=[pages[n] for n in order]), open(APP / f"data/{b['id']}.json", 'w'), ensure_ascii=False, separators=(',', ':'))
    meta.append(dict(id=b['id'], cat=b['cat'], title=b['title'], sub=b['sub'], short=b['short'], toc=toc, count=len(order)))
    # 原页图片
    dst = APP / f"img/{b['id']}"
    dst.mkdir(parents=True, exist_ok=True)
    for n in order:
        shutil.copyfile(W / f"out/{b['id']}/p{n}.webp", dst / f"p{n}.webp")

# ---------- 第四类：晶圆研习的工艺与 SPC/DOE 章节 ----------
pe = json.load(open(PE / 'book.json'))
CH4 = [('工艺流程与模块', ['B03', 'B04', 'B05', 'B06']),
       ('设备、量测与生产', ['B07', 'B08', 'B09']),
       ('SPC、DOE 与异常处理', ['B10', 'B11', 'B12']),
       ('现场案例', ['C01', 'C02', 'C03']),
       ('日语口头演练（SPC/DOE）', ['B23', 'B25'])]
chap = {c['id']: c for c in pe['chap']}
pe4 = dict(groups=[], refs=pe['refs'])
for gname, ids in CH4:
    pe4['groups'].append(dict(name=gname, chaps=[dict(id=i, name=chap[i]['name'], ja=chap[i]['ja'], sections=chap[i]['sections']) for i in ids]))
json.dump(pe4, open(APP / 'data/pe4.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---------- 术语卡 ----------
terms = json.load(open(W / 'terms.json'))
pemap = {}
for t in pe['terms']:
    for j in re.split(r'[／/｜、]', t[3]):
        pemap.setdefault(j.strip(), t)
SEP = ['的', '到', '并', '进入', '后', '叫', '称', '把', '是', '可用', '用']


def clean_zh(z):
    z = (z or '').strip()
    if len(z) > 6:
        for s in SEP:
            if s in z[1:] and len(z.split(s)[-1]) >= 2:
                z = z.split(s)[-1]
    return z.strip()


def kata_only(s):
    return re.fullmatch(r'[ァ-ヺー・／\s0-9A-Za-z]+', s) is not None


out_terms, jobs = [], []
for t in terms:
    ja = t['ja']
    peT = pemap.get(ja)
    zh = clean_zh(t['zh'])
    rd, auto = t['rd'], t['auto']
    audio = None
    if peT:
        if auto or not rd:
            rd, auto = peT[4], False
        if not zh:
            zh = peT[2]
        audio = f'../pe-study/audio/t/{peT[0]}.m4a'
    if kata_only(ja):
        rd, auto = '', False
    if not audio:
        h = hashlib.md5(ja.encode()).hexdigest()[:10]
        audio = f'audio/t/{h}.m4a'
        jobs.append([f't/{h}.m4a', ja.replace('／', '、').replace('｜', '、'), 13])
    out_terms.append(dict(ja=ja, rd=rd, auto=auto, zh=zh, en=t['en'], books=t['books'], a=audio))
# 自动注音只保留 pykakasi 与 OpenJTalk 一致的；不一致的不显示读音
import pyopenjtalk
def k2h(x): return ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in x)
def longnorm(h):
    h = re.sub(r'([おこそとのほもよろごぞどぼぽょ])う', r'\1ー', h)
    h = re.sub(r'([えけせてねへめれげぜでべぺ])い', r'\1ー', h)
    return re.sub(r'([うくすつぬふむゆるぐずづぶぷゅ])う', r'\1ー', h)
for t in out_terms:
    if t['auto']:
        ok = all(longnorm(k2h(pyopenjtalk.g2p(j, kana=True))).replace('・', '') == longnorm(k2h(r.replace(' ', '').replace('・', '')))
                 for j, r in zip(re.split(r'[／、]', t['ja']), re.split(r'[／、]', t['rd'])))
        if ok:
            t['auto'] = 'ok'
        else:
            t['rd'], t['auto'] = '', False
out_terms = [t for t in out_terms if '（' not in t['ja'] and '）' not in t['ja'] and t['ja'] != '日语' and len(t['ja']) >= 2]
jobs = [j for j in jobs if any(t['a'].endswith(j[0]) for t in out_terms)]
# 第四类：晶圆研习里工艺、设备、量测、生产、统计、DOE、质量类术语
CAT4 = {5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17}
pe_terms = [dict(ja=t[3], rd=t[4], auto=False, zh=t[2], en=re.sub(r'\s+/.*$', '', t[5]).strip(), books={'pe': [t[1]]}, a=f'../pe-study/audio/t/{t[0]}.m4a', note=t[7]) for t in pe['terms'] if t[1] in CAT4]
json.dump(dict(terms=out_terms + pe_terms, cats=[c[0] for c in pe['cats']]), open(APP / 'data/terms.json', 'w'), ensure_ascii=False, separators=(',', ':'))
(APP / 'tools').mkdir(exist_ok=True)
json.dump(jobs, open(APP / 'tools/term_jobs.json', 'w'), ensure_ascii=False, indent=0)
json.dump(meta, open(APP / 'data/books.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('pages', {m['id']: m['count'] for m in meta}, 'terms', len(out_terms), '+', len(pe_terms), 'jobs', len(jobs))
