"""把三本书和第四类合成一条去重后的学习路线 data/course.json。
每个主题只保留讲得最完整的一处；被去掉的页仍在「原书查阅」里。
条目写法：'b1:6-7' 页范围、'b2:44' 单页、'pe:B09' 晶圆研习整章、'pe:B11:234' 单节、'x:imr' 实操练习。"""
import json
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
D = APP / 'data'

COURSE = [
    ('开始之前', 'PE 做什么、数量级', [
        ('PE 在哪里发力', ['b1:111', 'b1:113']),
        ('先把数量级摆对', ['b1:6-7']),
    ]),
    ('一 化学基础', '原子与成键、溶液、氧化还原、速率与传质、表面（以《晶圆上的化学》为主）', [
        ('原子、成键与晶圆', ['b2:6-10', 'b1:14']),
        ('溶液物种、pH 与络合', ['b2:11-14']),
        ('氧化还原与自由能', ['b2:15-19']),
        ('反应动力学与传质', ['b2:20-23']),
        ('表面位点与界面', ['b2:24-26']),
    ]),
    ('二 电路与器件', '电路与电容、能带与掺杂、PN 结、MOS、MOSFET（以《从硅到一位数据》为主）', [
        ('电路、电势、电容与 RC', ['b1:29-35', 'b3:8']),
        ('能带、平衡与掺杂', ['b1:36-40']),
        ('漂移、扩散与 PN 结', ['b1:41-47']),
        ('MOS 电容与 C–V', ['b1:48-54']),
        ('MOSFET 与开关漏电', ['b1:55-63']),
    ]),
    ('三 DRAM', '单元、读写与感测、阵列、保持与刷新、电容材料', [
        ('存储类别、1T1C 与 MIM 电容', ['b1:64-66']),
        ('写入、电荷共享与感测', ['b1:67-69', 'b3:25']),
        ('阵列与访问时序', ['b1:70-71']),
        ('保持、漏电路径与刷新', ['b1:72-75', 'b3:28-29']),
        ('立体结构、访问管与系统层级', ['b1:76-79']),
        ('DRAM 电容的材料化学', ['b2:68-71']),
    ]),
    ('四 制程模块', '按工序走一遍：清洗、光刻、氧化、CVD/ALD、深孔、刻蚀、注入、接触、CMP', [
        ('制造总览与起始表面', ['b1:80-81']),
        ('晶圆清洗的表面化学', ['b2:44-47']),
        ('光刻：图形、光刻胶化学、分辨率与套刻', ['b1:83', 'b2:48-52', 'b1:85-86']),
        ('热氧化', ['b2:27-30']),
        ('CVD 与成膜路线', ['b2:31-35']),
        ('ALD', ['b2:36-39']),
        ('深孔里的覆盖', ['b2:40-43']),
        ('湿法刻蚀', ['b2:53-56']),
        ('等离子体干刻', ['b2:57-60', 'b1:100']),
        ('离子注入、退火与片电阻', ['b1:102-104']),
        ('接触与接触电阻', ['b1:107-108', 'b2:66']),
        ('CMP', ['b2:61-63']),
    ]),
    ('五 制程整合与良率', '截面、接触孔五道工序、跨工序窗口、良率', [
        ('读懂晶圆截面', ['b3:30-33']),
        ('跟着接触孔走过工序', ['b3:34', 'b3:37']),
        ('跨工序的窗口与误差传播', ['b3:38-41']),
        ('由工序量测走到产品良率', ['b3:42-45', 'b1:123']),
    ]),
    ('六 设备', '真空与气体、温度压力与反馈、等离子体设备、设备履历与腔室匹配', [
        ('真空、气体流量与抽速', ['b3:46-49']),
        ('温度、压力与反馈控制', ['b3:50-53']),
        ('等离子体与薄膜设备', ['b3:55', 'b3:57']),
        ('设备履历、FDC 与腔室匹配', ['b3:58-61', 'pe:B06:216']),
    ]),
    ('七 量测与数据', '数据怎么连起来、量测仪器、测量系统、晶圆图与分层', [
        ('把同一批数据连起来', ['b1:112']),
        ('量测工具与信号', ['b1:114', 'b3:62-64', 'b2:74-76']),
        ('测量系统分析', ['b1:115', 'x:grr']),
        ('层次、晶圆图与独立样本', ['b1:116-117']),
    ]),
    ('八 SPC 与工艺能力', '控制图、判异、Cp/Cpk，学完立刻练', [
        ('SPC 控制图与工艺能力', ['b3:70-73']),
        ('练习：I–MR 与 X̄–R', ['x:imr', 'x:xbar']),
        ('练习：判异规则与 Cp/Cpk', ['x:rules', 'x:cpk']),
    ]),
    ('九 DOE 与异常调查', '实验设计、相关与因果、异常调查与复机、生产指标', [
        ('DOE 与可以验证的因果', ['b3:74-77', 'pe:B11:234', 'pe:B11:236']),
        ('练习：2³ 全因子 DOE', ['x:doe']),
        ('量产异常怎样查到可复核', ['b3:78-81']),
        ('异常处理、证据清单与复机', ['pe:B12']),
        ('生产系统与制造指标', ['pe:B09']),
    ]),
    ('十 安全与日语现场', '设备安全、日语交接与会议问答、口头演练', [
        ('设备安全', ['b1:134']),
        ('日语交接与会议口头问答', ['b3:82-85']),
        ('口头演练：控制图报警', ['pe:B23']),
        ('口头演练：实验交互作用', ['pe:B25']),
    ]),
    ('十一 综合案例', '各书的案例和晶圆研习的现场案例', [
        ('线宽、保持和接触的三个案例', ['b1:127-133']),
        ('四份需要你下判断的工艺记录', ['b2:77-80']),
        ('贯穿实战与逐步解析', ['b3:86-93']),
        ('现场案例：维护、偏倚与拆批', ['pe:C01', 'pe:C02', 'pe:C03']),
    ]),
    ('十二 练习与复习', '闭卷练习、工艺计算、公式速查', [
        ('闭卷练习（从硅到一位数据）', ['b1:140-149']),
        ('闭卷练习（晶圆上的化学）', ['b2:81-84']),
        ('练习：工艺计算', ['x:calc']),
        ('公式速查', ['b1:138-139', 'b2:89-90', 'b3:98-99']),
    ]),
    ('附录', '随页自检答案与参考文献（术语表已并入术语卡）', [
        ('随页自检答案', ['b1:150-161', 'b2:85-88', 'b3:94-97']),
        ('参考文献', ['b1:171-176', 'b2:94-98', 'b3:103-105']),
    ]),
]

pages = {b: {p['n']: p['title'] for p in json.load(open(D / f'{b}.json'))['pages']} for b in ('b1', 'b2', 'b3')}
pe4 = json.load(open(D / 'pe4.json'))
pech = {c['id']: c for g in pe4['groups'] for c in g['chaps']}
XN = {'imr': 'I–MR 控制图', 'xbar': 'X̄–R 控制图', 'rules': '判异规则', 'cpk': 'Cp / Cpk', 'doe': '2³ 全因子 DOE', 'grr': '量具 R&R', 'calc': '工艺计算'}


def expand(ref):
    src, rest = ref.split(':', 1)
    if src in pages:
        a, _, b = rest.partition('-')
        out = []
        for n in range(int(a), int(b or a) + 1):
            assert n in pages[src], (ref, n)
            out.append(dict(s=src, n=n, t=pages[src][n]))
        return out
    if src == 'pe':
        cid, _, pg = rest.partition(':')
        secs = pech[cid]['sections']
        return [dict(s='pe', c=cid, n=s['page'], t=s['name']) for s in secs if not pg or s['page'] == int(pg)]
    if src == 'x':
        return [dict(s='x', id=rest, t='练习：' + XN[rest])]
    raise ValueError(ref)


units, seen = [], set()
for name, desc, lessons in COURSE:
    u = dict(name=name, desc=desc, lessons=[])
    for lname, refs in lessons:
        items = [it for r in refs for it in expand(r)]
        for it in items:
            k = json.dumps(it, sort_keys=True)
            assert k not in seen, ('重复', it)
            seen.add(k)
        u['lessons'].append(dict(name=lname, items=items))
    units.append(u)
json.dump(dict(units=units), open(D / 'course.json', 'w'), ensure_ascii=False, separators=(',', ':'))

used = {(i['s'], i['n']) for i in (json.loads(k) for k in seen) if i['s'] in pages}
total = sum(len(v) for v in pages.values())
dropped = {b: sorted(n for n in pages[b] if (b, n) not in used) for b in pages}
print('路线条目', len(seen), '书页', len(used), '/', total, '晶圆研习节', sum(1 for k in seen if '"s": "pe"' in k))
for b, ns in dropped.items():
    print(b, '未进路线', len(ns), ns)
