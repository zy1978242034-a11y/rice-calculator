(function appMain(Core, initialFoods) {
"use strict";
const VERSION=APP_VERSION,KEY="chou.weight.v2";
const $=id=>document.getElementById(id),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(x,d=1)=>x===null||x===undefined||!Number.isFinite(x)?"—":new Intl.NumberFormat("zh-CN",{maximumFractionDigits:d}).format(x);
const uuid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const labels={k:"热量",p:"蛋白质",f:"脂肪",c:"碳水",fiber:"膳食纤维",salt:"食盐相当量"};
const stages={cut:"减脂",maintain:"维持",gain:"增肌",custom:"自定义"};
let raw=null,persisted=null,S,storageProblem="",blocked=false,memoryOnly=false,mediaBusy=false;
let cover="",context={},currentToolFood=null,currentToolQty=0,undo=null;
const ui={tab:"today",day:Core.japanDay(),tool:"rice",trend:30,diet:"log",query:"",category:"",settingsTool:"",week:0,calcFood:null};
let timer;
function toast(t){
 const feedback=$("dialogFeedback");
 if($("dialog").open&&feedback){feedback.hidden=false;feedback.textContent=t;return;}
 $("toast").textContent=t;$("toast").classList.add("show");
 clearTimeout(timer);timer=setTimeout(()=>$("toast").classList.remove("show"),4200);
}
// MODULES
const iconPaths={
workout:'<path d="M2 12h5l3-6 4 12 3-6h5"/>',

today:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
diet:'<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M16 3v8h4M20 3v18"/>',
tools:'<rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M8 7h8M8 12h1m6 0h1M8 17h1m6 0h1"/>',
trend:'<path d="M4 3v17h17M7 15l4-5 4 2 5-7"/>',
me:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
rice:'<path d="M3 12h18a9 9 0 0 1-18 0ZM6 5c2 1-2 3 0 4m6-5c2 1-2 3 0 4m6-3c2 1-2 3 0 4"/>',
scale:'<rect x="3" y="4" width="18" height="17" rx="4"/><path d="M8 10a4 4 0 0 1 8 0l-4 2Z"/>',
photo:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 6-6 4 3 3-4 4 5"/>',
close:'<path d="m6 6 12 12M6 18 18 6"/>',
leaf:'<path d="M20 3C6 2 2 8 5 15c7 5 15-1 15-12ZM5 20l9-10"/>',
box:'<path d="m3 7 9-4 9 4-9 4Zm0 0v10l9 4 9-4V7M12 11v10"/>',
save:'<path d="M5 3h12l4 4v14H3V3ZM7 3v6h10V3M7 21v-7h10v7"/>'
};
function icon(n){return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[n]||iconPaths.tools)+'</svg>';}
function btn(t,a,val="",cls=""){return '<button type="button" class="btn '+cls+'" data-act="'+a+'" data-val="'+esc(val)+'">'+t+'</button>';}
function field(t,name,val="",opt={}){return '<label class="field"><span>'+t+'</span><input name="'+name+'" '+(opt.id?'id="'+opt.id+'" ':'')+'type="'+(opt.type||"number")+'" value="'+esc(val)+'" '+(opt.type==="text"||opt.type==="date"?"":'inputmode="decimal" step="any" min="'+(opt.min??0)+'" ')+(opt.max?'max="'+opt.max+'" ':'')+(opt.required?"required ":"")+(opt.placeholder?'placeholder="'+esc(opt.placeholder)+'" ':"")+(opt.extra||"")+'></label>';}
function select(t,name,options,value,opt={}){return '<label class="field"><span>'+t+'</span><select name="'+name+'" '+(opt.id?'id="'+opt.id+'" ':"")+'>'+options.map(o=>'<option value="'+esc(o[0])+'" '+(String(o[0])===String(value)?"selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select></label>';}
function panel(title,content,extra=""){return '<section class="card '+extra+'"><div class="section-title"><h2>'+title+'</h2></div>'+content+'</section>';}
function empty(t,extra=""){return '<div class="empty">'+icon("leaf")+'<p>'+t+'</p>'+extra+'</div>';}
function meta(n){return '<div class="mini-macros"><span class="p">P '+fmt(n.p)+'g</span><span class="f">F '+fmt(n.f)+'g</span><span class="c">C '+fmt(n.c)+'g</span><span>'+fmt(n.k,0)+' kcal</span></div>';}
function foodOptions(id){return S.foods.map(f=>[f.id,f.name+" · 每"+f.base+f.unit]);}
function mealOptions(selected){const a=S.meals.map(m=>[m.id,m.name]);if(selected&&!a.some(x=>x[0]===selected))a.push([selected,"原餐次"]);return a;}
function goal(){return Core.targetFor(S,ui.day);}
function entries(){return Core.dayEntries(S,ui.day);}
function mealName(id){return S.meals.find(m=>m.id===id)?.name||S.entries.find(e=>e.meal===id)?.mealName||"其他餐次";}
function currentWeight(){return [...S.weights].filter(x=>x.date<=Core.japanDay()).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.w??S.profile.w;}
function daily(){return S.daily[ui.day]||{};}
function renderToday(){
 const list=entries(),n=Core.aggregate(list),t=goal();
 return dashboardNutrition()+
 '<div class="quick-three">'+btn(icon("diet")+"记饮食","add","","primary")+btn(icon("workout")+"记运动","workout-add")+btn(icon("rice")+"算米饭","tool","rice")+'</div>'+
 dashboardExercise()+
 panel("当天的安排",'<div class="row wrap">'+select("活动类型","dayType",[["rest","休息"],["strength","力量训练"],["run","跑步"],["both","力量＋跑步"]],daily().type||"rest",{id:"dayType"})+'<div class="grow"><span class="muted">用于计划，完成的活动请记入「运动」</span></div></div><div class="meal-overview">'+S.meals.map(m=>{const total=Core.aggregate(list.filter(e=>e.meal===m.id));return '<button class="meal-overview-row" data-act="add" data-val="'+esc(m.id)+'"><span>'+esc(m.name)+'<small>计划 '+fmt(t?t.k*m.ratio/100:null,0)+' kcal · '+m.ratio+'%</small></span><strong>'+fmt(total.k,0)+'<small> kcal 已记录</small></strong></button>';}).join("")+'</div>'+btn("调整餐次与比例","meals","","plain full"))+
 '<div class="two-col">'+panel("纤维与食盐",'<p>膳食纤维 <strong>'+fmt(n.fiber)+' g</strong>'+(n.unknown.fiber?' <small>仅已知部分</small>':"")+'</p><p>食盐相当量 <strong>'+fmt(n.salt,2)+' g</strong>'+(n.unknown.salt?' <small>仅已知部分</small>':"")+'</p>')+panel("日常记录",'<p>饮水 <strong>'+fmt(daily().water,0)+' ml</strong></p><p>睡眠 <strong>'+fmt(daily().sleep)+' 小时</strong></p>'+btn("填写记录","daily","","small plain"))+'</div>';
}
function recordRow(e){return '<div class="record-row"><div class="grow"><strong>'+esc(e.name)+'</strong><p>'+fmt(e.displayQty??e.qty,3)+' '+esc(Data.unitLabel(e.displayUnit??e.unit))+(e.food.estimated?" · 估算份量":"")+'</p>'+meta(e.nutrients)+'</div><div class="record-actions">'+btn("修改","edit",e.id,"tiny plain")+btn("删除","delete",e.id,"tiny plain danger")+'</div></div>';}
function renderDietLog(){
 const list=entries(),t=goal(),allMeals=[...S.meals];[...new Set(list.map(e=>e.meal))].filter(id=>!allMeals.some(m=>m.id===id)).forEach(id=>allMeals.push({id,name:mealName(id),ratio:0}));
 return '<div class="toolbar">'+btn("复制昨天的饮食","copy","","plain")+btn("餐次分配","meals","","plain")+btn("常吃组合","favorites","","plain")+btn("整锅备餐","tool","prep","plain")+'</div>'+
 (t?'<div class="distribution" aria-label="各餐计划热量占比">'+S.meals.map((m,i)=>'<span style="flex:'+m.ratio+';background:var(--meal'+i%4+')" title="'+esc(m.name)+' '+m.ratio+'%"></span>').join("")+'</div>':"")+
 allMeals.map(m=>{const a=list.filter(e=>e.meal===m.id),n=Core.aggregate(a);return panel(esc(m.name),'<div class="meal-budget"><span>计划 '+fmt(t?t.k*m.ratio/100:null,0)+' kcal</span><span>已记 '+fmt(n.k,0)+' kcal</span></div>'+(t?'<div class="hint">计划 P '+fmt(t.p*m.ratio/100)+'g · F '+fmt(t.f*m.ratio/100)+'g · C '+fmt(t.c*m.ratio/100)+'g</div>':"")+(a.length?a.map(recordRow).join(""):empty("还没有实际摄入记录"))+'<div class="row">'+btn("添加食物","add",m.id,"small primary")+(a.length?btn("收藏这一餐","favorite-save",m.id,"small plain"):"")+'</div>');}).join("");
}
function renderTools(){
 const tabs=[["rice","米饭"],["food","食材 / 燕麦"],["prep","整锅备餐"]];
 return '<div class="toolbar" aria-label="备餐与换算">'+
   tabs.map(([id,title])=>btn(title,"tool",id,id===ui.tool?"small primary":"small plain")).join("")+
   '</div>'+({rice:riceView,food:foodView,prep:prepView}[ui.tool]||riceView)();
}
function riceView(){
 return panel("米饭计算器",'<form id="riceCalc">'+select("输入什么？","mode",[["carb","目标碳水（g）"],["raw","生米重量（g）"],["cooked","熟米饭重量（g）"]],"carb")+field("输入数值","value",60,{required:true})+'<div id="cookedFields" hidden>'+select("熟饭的营养依据","basis",[["table","熟饭营养表 / 包装"],["batch","本锅生米与熟饭实测"]],"table")+field("每100g熟饭的总碳水（g）","density",S.rice.density)+'<div id="batchRice" hidden><div class="two-col">'+field("整锅生米（g）","batchDry",150)+field("整锅熟饭实测（g）","batchCooked",315)+'</div><p class="hint">以生米营养按整锅熟饭重量分摊；未计淘米和烹饪损失。</p></div></div><details><summary>加水、出饭率与辅助单位</summary><div class="two-col">'+field("米 : 总水量 = 1 :","ratio",S.rice.ratio)+field("预计熟饭 / 生米重量","yield",S.rice.yield)+field("1合生米约（g）","go",S.rice.go)+'</div><p class="hint">总水量包含淘米后残留水，若按此重量比例加水，不要再按刻度额外补一遍。出饭率是独立估算参数，称量整锅熟饭可校准。</p></details></form><div id="riceResult" class="calc-result" aria-live="polite"></div>'+btn("以此份量记为一餐","tool-record","","primary full")+btn("保存这组换算参数","rice-settings","","plain full")+'<p class="hint">熟饭营养表与本锅标定是两种不同依据。修改碳水浓度只修改碳水；其他成分仍按熟饭表，包装有完整信息时请建立独立食品。</p>');
}
function metabolicView(){
 const p=S.profile;let result="";try{const r=Core.rmr(p);result='<div class="stat-grid"><div><span>静息代谢估算</span><strong>'+fmt(r.rest,0)+'</strong><small>kcal / 日</small></div><div><span>维持热量估算</span><strong>'+fmt(r.tdee,0)+'</strong><small>kcal / 日</small></div></div>'+btn("以维持热量为起点调整目标","metabolic-goal",Math.round(r.tdee),"primary full");}catch{result=empty("填写完整资料后显示估算结果");}
 return panel("静息代谢与维持热量",profileForm("metabolicProfile")+result+'<details><summary>公式与计算依据</summary><p class="hint">Mifflin–St Jeor：10×体重kg＋6.25×身高cm－5×年龄＋常数；男性参数＋5，女性参数－161。维持热量＝静息代谢估算×自选活动系数。活动系数应包含日常活动和平均运动，不再叠加运动手表热量。</p><p class="hint"><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener">Mifflin等，1990，原始论文</a>。估算不等于实际测量，可结合摄入与体重趋势手动调整。</p></details>');
}
function carbView(){
 const t=goal();return panel("体重 × 碳水系数",'<form id="carbCalc"><div class="two-col">'+field("体重（kg）","w",currentWeight()??"",{placeholder:"输入当前体重"})+field("碳水系数（g/kg）","coef",3,{max:15})+field("蛋白质（g/日）","p",t?.p??120)+field("脂肪（g/日）","f",t?.f??60)+'</div></form><div id="carbResult" aria-live="polite"></div><p class="hint">系数是自选参数，不是运动量诊断。表格热量按4P＋9F＋4C估算。可滚动比较不同体重与系数。</p>')+panel("热量与三大营养素对照",'<div class="table-scroll" id="energyTable"></div><p class="hint">保持上方蛋白质、脂肪不变，由热量预算反算碳水；这两张表对应两种不同的计算方向。</p>');
}
function prepView(){
 return panel("做一锅，分成几餐",'<form id="prepForm">'+field("备餐名称","name","",{type:"text",placeholder:"例如：三盒燕麦饭",required:true})+'<div id="ingredientRows">'+ingredientRow()+"</div>"+btn("添加一种食材","ingredient-add","","plain full")+'<div class="two-col">'+field("全部食物做好后的总重（g）","weight","",{required:true})+field("分成几份","portions",3,{required:true,extra:'step="1"'})+'</div><div id="prepPreview" class="calc-result"></div><button class="btn primary full" type="submit">保存整锅备餐</button><p class="hint">食材按所选生重、干重或包装单位输入。总重包含烹饪后保留的水；只加水不会增加总热量。保存备餐不会计入当天摄入。</p></form>')+
 panel("已保存的备餐",S.batches.length?S.batches.map(b=>'<div class="batch-card"><div class="row"><div class="grow"><strong>'+esc(b.name)+'</strong><p>总重 '+fmt(b.weight)+'g · 每份 '+fmt(b.weight/b.portions)+'g</p></div>'+btn("取一份记录","batch-record",b.id,"small primary")+'</div>'+meta(Core.nutrient(b.food,b.weight/b.portions))+'<p class="hint">尚未记入饮食的重量：'+fmt(Core.remaining(S,b))+'g · 可跨日期记录</p></div>').join(""):empty("保存后，每一份都可以独立记入不同日期"));
}
function ingredientRow(){return '<div class="ingredient-row">'+select("食材","ingredientFood",foodOptions(),"oats")+field("用量","ingredientQty",100)+btn("移除","ingredient-remove","","tiny plain")+'</div>';}
function chart(){
 const end=Core.japanDay(),start=Core.shiftDay(end,1-ui.trend),a=S.weights.filter(x=>x.date>=start&&x.date<=end).sort((a,b)=>a.date.localeCompare(b.date));
 if(!a.length)return empty("还没有这一时段的体重记录",btn("记第一条体重","weight","","primary"));
 const ys=a.map(x=>x.w);for(let i=0;i<ui.trend;i++){const z=Core.average(S.weights,Core.shiftDay(start,i));if(z)ys.push(z.value);}const min=Math.floor(Math.min(...ys)-0.5),max=Math.ceil(Math.max(...ys)+0.5),range=max-min||1;
 const x=d=>36+(+new Date(d+"T12:00:00Z")-+new Date(start+"T12:00:00Z"))/(864e5*(ui.trend-1))*304,y=w=>160-(w-min)/range*125;
 let g="";for(let i=0;i<4;i++){const v=min+range*i/3;g+='<line x1="36" y1="'+y(v)+'" x2="344" y2="'+y(v)+'" stroke="#e6ece9"/><text x="2" y="'+(y(v)+4)+'">'+fmt(v)+'</text>';}
 const measured=a.map(p=>x(p.date)+","+y(p.w)).join(" ");
 const av=[];for(let i=0;i<ui.trend;i++){const d=Core.shiftDay(start,i),z=Core.average(S.weights,d);if(z)av.push(x(d)+","+y(z.value));}
 return '<svg class="weight-chart" viewBox="0 0 360 190" role="img" aria-label="体重实测值和最近7个自然日内有记录日期的平均值">'+g+'<polyline points="'+av.join(" ")+'" fill="none" stroke="#b29bdf" stroke-width="2.4" stroke-dasharray="5 4"/><polyline points="'+measured+'" fill="none" stroke="#17765b" stroke-width="2.8"/>'+a.map(p=>'<circle cx="'+x(p.date)+'" cy="'+y(p.w)+'" r="3.4" fill="#17765b"><title>'+p.date+" "+p.w+'kg</title></circle>').join("")+'<text x="36" y="185">'+start.slice(5)+'</text><text x="302" y="185">'+end.slice(5)+'</text></svg><p class="hint">实线：称重记录 · 虚线：7日窗口平均（缺失日期不按0计算）。</p>';
}
function renderTrend(){
 const end=Core.japanDay(),a=[...S.weights].filter(x=>x.date<=end).sort((a,b)=>a.date.localeCompare(b.date)),last=a.at(-1),avg=Core.average(S.weights,end),prev=Core.average(S.weights,Core.shiftDay(end,-7));
 const recent=[...new Set(S.entries.filter(e=>e.date>=Core.shiftDay(end,-6)&&e.date<=end).map(e=>e.date))].sort();
 const avgK=recent.length?recent.reduce((sum,d)=>sum+Core.aggregate(Core.dayEntries(S,d)).k,0)/recent.length:null;
 return '<div class="page-head"><div><span class="eyebrow muted">YOUR PROGRESS</span><h1>看长期的变化</h1><p>体重波动与营养摄入一起看。</p></div>'+btn(icon("plus")+"记体重","weight","","primary")+'</div>'+
 '<div class="summary-grid">'+panel("最近体重",'<div class="big">'+fmt(last?.w)+'<small> kg</small></div><p class="hint">'+esc(last?.date||"尚未记录")+'</p>')+panel("近7日平均",'<div class="big">'+fmt(avg?.value)+'<small> kg</small></div><p class="hint">'+(avg?"包含 "+avg.count+" 次称重":"等待称重记录")+'</p>')+panel("与前7日相比",'<div class="big">'+(avg&&prev?(avg.value-prev.value>0?"+":"")+fmt(avg.value-prev.value):"—")+'<small> kg</small></div><p class="hint">比较两个自然周窗口</p>')+'</div>'+
 (S.profile.goalWeight?panel("阶段目标",'<p>目标体重 <strong>'+fmt(S.profile.goalWeight)+' kg</strong> · 距最近记录 '+fmt(last?Math.abs(last.w-S.profile.goalWeight):null)+' kg</p><p class="hint">可在“我的”中调整阶段目标。</p>'):"")+panel("体重趋势",'<div class="toolbar">'+[30,90].map(n=>btn("近"+n+"天","trend-range",n,ui.trend===n?"small primary":"small plain")).join("")+'</div>'+chart())+
 workoutWeek()+panel("近7日饮食记录",'<p>有记录日期的日均热量 <strong>'+fmt(avgK,0)+' kcal</strong></p><p class="hint">只计算有记录的 '+recent.length+' 天，漏记可能造成偏差。</p>'+(recent.length?'<div class="intake-bars">'+recent.map(d=>{const n=Core.aggregate(Core.dayEntries(S,d)),t=Core.targetFor(S,d);return '<div><span>'+d.slice(5)+'</span><div class="bar-track"><span style="width:'+Math.min(100,n.k/(t?.k||3000)*100)+'%"></span></div><strong>'+fmt(n.k,0)+'</strong></div>';}).join("")+'</div>':empty("记录饮食后显示每日比较")))+
 panel("称重历史",a.length?a.slice(-20).reverse().map(w=>'<button class="weight-row" data-act="weight" data-val="'+w.date+'"><span>'+w.date+(w.waist?' · 腰围 '+fmt(w.waist)+'cm':"")+'</span><strong>'+fmt(w.w)+' kg</strong></button>').join(""):empty("建议在相近条件下记录，便于比较"));
}
function profileForm(id){
 const p=S.profile;return '<form id="'+id+'"><div class="two-col">'+field("当前参考体重（kg）","w",p.w??"",{placeholder:"请填写"})+field("身高（cm）","h",p.h??"",{placeholder:"请填写"})+field("年龄（岁）","age",p.age??"",{placeholder:"请填写"})+select("公式采用的性别参数","sex",[["","请选择"],["male","男性参数"],["female","女性参数"]],p.sex)+field("活动系数（自选）","pal",p.pal)+field("阶段目标体重（kg，可空）","goalWeight",p.goalWeight??"")+'</div><p class="hint">资料不完整时，仍可手动设置营养目标。修改参考体重不会自动改写历史目标或新增称重。</p><button class="btn primary full" type="submit">'+(id==="metabolicProfile"?"保存资料并计算":"保存身体资料")+'</button></form>';
}
function renderMe(){
 if(ui.settingsTool)return '<div class="page-head"><h1>我的</h1>'+btn("返回设置","settings","","plain")+'</div>'+
   (ui.settingsTool==="metabolic"?metabolicView():carbView());
 return '<div class="page-head"><div><span class="eyebrow muted">PERSONAL SETTINGS</span><h1>我的方案与数据</h1><p>自己的参数，自己的节奏。</p></div><span class="version">v'+VERSION+'</span></div>'+
 panel("身体资料",profileForm("profileForm")+btn("静息代谢与维持热量","tool","metabolic","plain full"))+
 panel("阶段与营养目标",'<p>当前阶段：<strong>'+esc(stages[goal()?.stage]||"未设置")+'</strong></p>'+btn("设置阶段 / 热量 / PFC","goal","","primary full")+btn("设置餐次与分配","meals","","plain full")+btn("营养与碳水对照表","tool","carb","plain full")+'<details><summary>目标历史</summary>'+S.goals.slice().reverse().map(g=>'<div class="history-line">'+g.from+" 起 · "+esc(stages[g.target.stage]||"自定义")+meta(g.target)+'</div>').join("")+'</details>')+
 panel("封面照片",'<p class="hint">选择你提供的照片，保存在本机。照片不会上传到公开网页。</p>'+btn(icon("photo")+"从相册设置封面","cover","","primary full")+'<label class="field"><span>照片垂直位置</span><input id="coverPosition" type="range" min="0" max="100" value="'+S.coverPosition+'"></label>')+
 panel("备份与文件",'<p class="hint">记录保存在当前浏览器 / 桌面App所在设备，暂不跨设备同步。清理网站数据、换浏览器或换手机前请导出。Safari与桌面App之间的数据共享取决于系统，请在主要入口持续记录。</p>'+btn("导出完整备份（含封面）","export","","primary full")+btn("导入备份","import","","plain full")+btn("下载独立HTML文件","download-html","","plain full")+(raw!==null?btn("导出受保护的原始数据","export-raw","","danger full"):""))+
 panel("添加到iPhone主屏幕",'<ol class="instructions"><li>用 Safari 打开当前网页。</li><li>点“分享”，选择“添加到主屏幕”。</li><li>名称保留为“チョウの体重管理”，点“添加”。</li></ol><p class="hint">首次联网打开并完成资源缓存后，可离线使用主要功能。离线状态取决于资源是否已成功缓存。</p>'+btn("检查网页更新","update","","plain full")+'<p class="hint" id="cacheStatus">'+("onLine" in navigator&&!navigator.onLine?"当前离线":"联网状态下可检查新版本")+'</p>')+
 panel("数据与计算依据",'<p class="hint">通用食材来自日本文部科学省。包装食品数据来自厂商官网。可在食品库查看每项来源，实际商品以包装为准。</p><p class="hint">营养目标使用4P＋9F＋4C估算热量；饮食记录优先使用标签 / 成分表热量，因此两者可存在差异。总碳水包含膳食纤维，不再重复加一次纤维。</p><p class="hint">未标注的纤维、盐等保存为“未知”。基础计算只处理数值，不能用摄入记录推断营养缺乏或诊断。</p><a class="text-link" href="https://fooddb.mext.go.jp/" target="_blank" rel="noopener">查看日本食品成分数据库</a>');
}
function render(){
 $("view").innerHTML=({today:renderToday,diet:renderDiet,workout:renderExercise,trend:renderTrend,me:renderMe}[ui.tab]||renderToday)();
 $("dateInput").value=ui.day;$("dateLabel").textContent=ui.day===Core.japanDay()?"今日":ui.day.slice(5).replace("-"," / ");
 $("storageAlert").hidden=!storageProblem;$("storageAlert").textContent=storageProblem;
 document.querySelectorAll("[data-tab]").forEach(b=>{b.classList.toggle("active",b.dataset.tab===ui.tab);b.setAttribute("aria-current",b.dataset.tab===ui.tab?"page":"false");});
 const thumb=$("coverThumb");
 thumb.innerHTML=cover?'<img alt="" src="'+esc(cover)+'" style="object-position:center '+S.coverPosition+'%">':icon("photo");
 thumb.setAttribute("aria-label",cover?"查看封面":"设置封面");
 calcCurrent();
}
function modal(title,html,ctx={}){
 context=ctx;
 const d=$("dialog");
 d.innerHTML='<div class="dialog-head"><h2 id="dialogTitle">'+title+'</h2><button class="btn icon-btn" type="button" data-act="close" aria-label="关闭弹窗">'+icon("close")+'</button></div>'+
  '<div id="dialogFeedback" class="dialog-feedback" role="status" hidden></div><div class="dialog-body">'+html+'</div>';
 d.scrollTop=0;
 if(!d.open)d.showModal();
}
function closeModal(){const d=$("dialog");if(d.open)d.close();context={};}
function goalDialog(k=null){
 const t=goal()||{p:130,f:50,k:2200,c:307.5,stage:"cut",mode:"energy"};
 modal("营养目标与阶段",'<form id="goalForm">'+select("应用范围","scope",[["version","从生效日起使用的新方案"],["day","仅修改当前查看日期"]],"version")+field("新方案生效日期","from",ui.day>=Core.japanDay()?ui.day:Core.japanDay(),{type:"date",extra:'min="'+Core.japanDay()+'"'})+select("阶段","stage",[["cut","减脂"],["maintain","维持"],["gain","增肌"],["custom","自定义"]],t.stage)+'<div class="toolbar">'+btn("减脂P130/F50","preset","cut","small plain")+btn("维持/增肌P120/F60","preset","maintain","small plain")+'</div>'+select("计算方向","mode",[["energy","热量优先，反算碳水"],["grams","固定P/F/C，计算热量"],["coefficient","按体重系数计算碳水"]],k?"energy":t.mode||"energy")+'<div class="two-col">'+field("蛋白质（g）","p",t.p)+field("脂肪（g）","f",t.f)+'<div class="goal-energy">'+field("热量目标（kcal）","k",k??t.k)+'</div><div class="goal-grams">'+field("碳水（g）","c",t.c)+'</div><div class="goal-coef">'+field("参考体重（kg）","w",currentWeight()??"")+'</div><div class="goal-coef">'+field("碳水系数（g/kg）","coef",3)+'</div></div><div id="goalPreview" class="calc-result"></div><p class="hint">模板来自既有讨论，可自由调整。2200kcal是首次打开的示例输入，尚未自动成为个人目标。方案保存为当时的数值，不随之后体重变化自动改写。</p><button class="btn primary full" type="submit">保存目标</button></form>');goalPreview();
}
function goalPreview(){
 try{const f=$("goalForm"),v=Object.fromEntries(new FormData(f));document.querySelectorAll(".goal-energy").forEach(x=>x.hidden=v.mode!=="energy");document.querySelectorAll(".goal-grams").forEach(x=>x.hidden=v.mode!=="grams");document.querySelectorAll(".goal-coef").forEach(x=>x.hidden=v.mode!=="coefficient");f.elements.from.closest("label").hidden=v.scope==="day";const t=Core.goal(v);$("goalPreview").innerHTML=meta(t)+'<p>'+fmt(t.k,0)+' kcal / 日</p>';}catch(e){$("goalPreview").textContent=e.message;}
}
function weightDialog(day=""){
 day=day||ui.day;const w=S.weights.find(x=>x.date===day);
 modal("记录体重",'<form id="weightForm">'+field("日期","date",day,{type:"date",required:true,extra:'max="'+Core.japanDay()+'"'})+field("体重（kg）","w",w?.w??"",{required:true,placeholder:"例如75.0"})+field("腰围（cm，可空）","waist",w?.waist??"")+field("备注（可空）","note",w?.note??"",{type:"text",extra:'maxlength="200"'})+'<p class="hint">同一天再次保存会更新该日记录。当前参考体重与营养目标不会自动改变。</p><button class="btn primary full" type="submit">保存称重</button>'+(w?btn("删除这一天的称重","weight-delete",day,"plain danger full"):"")+'</form>');
}
function foodDialog(id){
 const f=id?S.foods.find(item=>item.id===id):{base:100,unit:"g",source:"商品包装"};
 if(!f)return;
 const txt=(label,key,max)=>field(label,key,f[key]??"",{type:"text",extra:'maxlength="'+max+'"'});
 modal(id?"编辑食品标签":"添加食品标签",'<form id="foodForm">'+
  field("中文名（写明生熟、带皮或口味）","name",f.name??"",{type:"text",required:true,extra:'maxlength="120"'})+
  '<div class="two-col">'+txt("日文名（可空）","ja",260)+txt("搜索别名（可空）","aliases",260)+
  select("类别","category",Data.groups.map(g=>[g,g]),f.category||"其他")+
  field("标签基准用量","base",f.base,{min:.0001,required:true})+
  select("标签基准单位","unit",[["g","g"],["ml","mL"],["份","份 / 包 / 个"]],f.unit)+
  field("每份净重或容量（可空）","portion",f.portion??"",{min:.01})+
  select("每份净重或容量的单位","portionUnit",[["g","g"],["ml","mL"]],f.unit==="ml"?"ml":"g")+
  field("一勺约多少 g（可空）","scoop",f.scoop??"",{min:.01})+
  field("热量 kcal（可空）","k",f.energyEstimated?"":f.k??"")+
  field("蛋白质 g / たんぱく質","p",f.p??"",{required:true})+
  field("脂肪 g / 脂質","f",f.f??"",{required:true})+
  field("总碳水 g / 炭水化物","c",f.c??"")+field("糖质 g / 糖質（可空）","sugar",f.sugar??"")+
  field("膳食纤维 g（可空）","fiber",f.fiber??"")+field("食盐相当量 g（可空）","salt",f.salt??"")+
  '</div><p class="hint">例：标签按每 1 份标注，一份粉重 28 g，就填基准 1 份、每份净重 28 g。填写勺重后才可用勺记录。总碳水填过一次即可，若留空须同时填糖质与纤维。热量留空则估算。</p>'+
  txt("品牌或数据来源","source",500)+txt("来源网址（HTTPS，可空）","url",2000)+
  '<button type="submit" class="btn primary full">保存食品</button></form>',{foodId:id});
}
function saveFood(v){
 const fiber=Core.optional(v.fiber),sugar=Core.optional(v.sugar),direct=Core.optional(v.c);
 if(direct===null&&(fiber===null||sugar===null))throw Error("请填写总碳水，或同时填写糖质和纤维。");
 const c=direct??sugar+fiber,k=Core.optional(v.k),p=Core.num(v.p),f=Core.num(v.f);
 const portion=Core.optional(v.portion,.01,100000);
 let unit=v.unit,base=Core.num(v.base,.0001,100000);
 if(portion!==null&&unit==="份"){base*=portion;unit=v.portionUnit;}
 if(portion!==null&&unit!==v.portionUnit)throw Error("每份净重或容量的单位须与食品基准一致");
 const food={id:context.foodId||uuid(),name:v.name.trim(),ja:v.ja.trim(),aliases:v.aliases.trim(),
  category:v.category,base,unit,portion,scoop:Core.optional(v.scoop,.01,1000),k:k??4*p+9*f+4*c,p,f,c,
  sugar,fiber,salt:Core.optional(v.salt),source:v.source.trim()||"用户自定义",url:v.url.trim(),
  energyEstimated:k===null,updated:Core.japanDay()};
 if(["rice-raw","rice-cooked"].includes(food.id)&&unit!=="g")throw Error("米饭计算器使用克，请保留这项食品的 g 单位。");
 Data.foodValid(food);
 if(save(d=>{
  const i=d.foods.findIndex(x=>x.id===food.id);
  if(i<0)d.foods.push(food);else d.foods[i]=food;
 })){closeModal();toast("食品已保存");}
}
function mealsDialog(){
 modal("餐次与营养分配",'<form id="mealsForm"><div id="mealRows">'+S.meals.map(m=>mealRow(m)).join("")+'</div>'+btn("新增一餐","meal-add","","plain full")+'<p id="mealSum" class="hint"></p><p class="hint">餐名和时间可自由命名，例如“晚餐 / 练后”。不吃练前餐时无需单列；各餐比例合计100%。</p><button class="btn primary full" type="submit">保存餐次</button></form>');mealSum();
}
function mealRow(m={id:uuid(),name:"加餐",ratio:0}){return '<div class="mealrow"><input type="hidden" name="id" value="'+esc(m.id)+'">'+field("餐次名称","name",m.name,{type:"text",required:true,extra:'maxlength="40"'})+field("全天占比（%）","ratio",m.ratio)+btn("移除","meal-remove","","tiny plain")+'</div>';}
function mealSum(){const f=$("mealsForm");if(!f)return;const vals=new FormData(f).getAll("ratio");$("mealSum").textContent="目前合计："+fmt(vals.reduce((s,x)=>s+Number(x||0),0))+"%";}
function favoritesDialog(){
 modal("常吃组合",S.favorites.length?S.favorites.map(f=>'<div class="batch-card"><strong>'+esc(f.name)+'</strong>'+meta(Core.aggregate(f.items.map(e=>Core.nutrient(e.food,e.qty))))+btn("调整用量并记录","favorite-record",f.id,"primary small")+'</div>').join(""):empty("在“饮食”页记录一餐后，点击“收藏这一餐”。"));
}
function dailyDialog(){
 const d=daily();modal("饮水与睡眠",'<form id="dailyForm">'+field("全天饮水（ml，可空）","water",d.water??"")+field("睡眠（小时，可空）","sleep",d.sleep??"")+field("当日备注","note",d.note??"",{type:"text",extra:'maxlength="300"'})+'<button class="btn primary full" type="submit">保存记录</button></form>');
}
function calcCurrent(){
 if(ui.tab==="diet"&&ui.diet==="tools"){
  if(ui.tool==="rice")riceCalc();
  if(ui.tool==="food")foodCalc();
  if(ui.tool==="prep")prepPreview();
 }
 if(ui.tab==="me"&&ui.settingsTool==="carb")carbCalc();
}
function riceCalc(){
 const f=$("riceCalc");if(!f)return;
 const input=Object.fromEntries(new FormData(f));$("cookedFields").hidden=input.mode!=="cooked";$("batchRice").hidden=input.basis!=="batch";
 try{
 const rawFood=S.foods.find(x=>x.id==="rice-raw")||initialFoods[0],cookedFood=S.foods.find(x=>x.id==="rice-cooked")||initialFoods[1],r=Core.rice(input,rawFood,cookedFood);
 currentToolFood={...r.food,estimated:r.estimate,source:r.food.source||"米饭换算"};currentToolQty=r.wet;
 $("riceResult").innerHTML='<div class="stat-grid">'+(input.mode==="cooked"?'<div><span>已输入熟饭</span><strong>'+fmt(r.wet)+'</strong><small>g</small></div><div><span>总碳水</span><strong>'+fmt(r.n.c)+'</strong><small>g</small></div>':'<div><span>生米重量</span><strong>'+fmt(r.dry)+'</strong><small>g · 约 '+fmt(r.go,2)+' 合</small></div><div><span>总水量</span><strong>'+fmt(r.water)+'</strong><small>ml，含残留水</small></div><div><span>预计熟米饭</span><strong>'+fmt(r.wet)+'</strong><small>g · 出饭率估算</small></div>')+'</div>'+meta(r.n)+(input.mode!=="cooked"?'<p class="hint">准备整锅不等于吃下整锅；记录时填写实际吃了多少熟饭。</p>':"");
 }catch(e){currentToolFood=null;$("riceResult").textContent=e.message;}
}
function carbCalc(){
 const f=$("carbCalc");if(!f)return;try{
 const v=Object.fromEntries(new FormData(f)),t=Core.goal({...v,mode:"coefficient"}),w=Number(v.w),coef=Number(v.coef);
 const weights=[...new Set([60,65,70,75,80,w])].sort((a,b)=>a-b),coefs=[...new Set([2.5,3,3.5,4,4.5,5,coef])].sort((a,b)=>a-b);
 $("carbResult").innerHTML='<div class="stat-grid"><div><span>每天总碳水</span><strong>'+fmt(t.c)+'</strong><small>g</small></div><div><span>对应估算热量</span><strong>'+fmt(t.k,0)+'</strong><small>kcal</small></div></div><div class="table-scroll"><table><thead><tr><th>g/kg</th>'+weights.map(x=>'<th class="'+(x===w?"selected":"")+'">'+fmt(x)+'kg</th>').join("")+'</tr></thead><tbody>'+coefs.map(c=>'<tr><th>'+fmt(c,2)+'</th>'+weights.map(kg=>'<td class="'+(kg===w&&c===coef?"selected":"")+'">'+fmt(c*kg)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>'+btn("将此组合设为目标","carb-goal","","plain full");
 $("energyTable").innerHTML='<table><thead><tr><th>热量 kcal</th><th>P g</th><th>F g</th><th>C g</th></tr></thead><tbody>'+[1800,1900,2000,2100,2200,2300,2400,2500,2600].map(k=>{const c=(k-4*t.p-9*t.f)/4;return '<tr><th>'+k+'</th><td>'+fmt(t.p)+'</td><td>'+fmt(t.f)+'</td><td>'+(c>=0?fmt(c):"预算不足")+'</td></tr>';}).join("")+'</tbody></table>';
 }catch(e){$("carbResult").textContent=e.message;$("energyTable").textContent="填写完整参数后显示对照表";}
}
function prepData(){
 const f=$("prepForm"),names=new FormData(f),ids=names.getAll("ingredientFood"),qtys=names.getAll("ingredientQty");
 if(!ids.length)throw Error("至少添加一种食材");
 const items=ids.map((id,i)=>{const food=S.foods.find(x=>x.id===id),qty=Core.num(qtys[i],0.0001,100000);if(!food)throw Error("请先选择食品");return {food:clone(food),qty};});
 const n=Core.aggregate(items.map(e=>Core.nutrient(e.food,e.qty))),weight=Core.num(names.get("weight"),0.01,100000),portions=Core.num(names.get("portions"),1,1000);
 if(!Number.isInteger(portions))throw Error("份数应为整数");return {items,n,weight,portions,name:String(names.get("name")||"").trim()};
}
function prepPreview(){
 try{const b=prepData();$("prepPreview").innerHTML='<p>每份 '+fmt(b.weight/b.portions)+' g</p>'+meta(Core.nutrient(Core.scaledFood("备餐",b.n,b.weight),b.weight/b.portions));}catch(e){if($("prepPreview"))$("prepPreview").textContent="填写食材、成品总重和份数，查看每份营养。";}
}
function makeEntry(food,qty,day,meal,id=uuid()){
 if(!Core.validDay(day)||day>Core.japanDay())throw Error("实际摄入日期不能晚于今天");
 const amount=Core.num(qty,0.0001,100000);Core.foodValid(food);
 return {id,date:day,meal,mealName:mealName(meal),name:food.name,qty:amount,unit:food.unit,food:clone(food),nutrients:Core.nutrient(food,amount),batchId:food.batchId||null};
}
function download(content,name,type){
 const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function downloadHtml(){
 try{
 let html;if(location.protocol==="https:"||location.protocol==="http:"){const r=await fetch("./index.html",{cache:"reload"});if(!r.ok)throw Error();html=await r.text();}
 else{const doc=document.documentElement.cloneNode(true);for(const id of ["view","dialog","coverThumb","toast","storageAlert"])doc.querySelector("#"+id).innerHTML="";
 doc.querySelector("#dialog").removeAttribute("open");doc.querySelector("#toast").classList.remove("show");
 for(const id of ["storageAlert","updateBar","undoBar"])doc.querySelector("#"+id).hidden=true;html="<!doctype html>\n"+doc.outerHTML;}
 download(html,"チョウの体重管理.html","text/html;charset=utf-8");toast("HTML文件已生成；添加主屏幕请使用网页地址");
 }catch{toast("下载失败，联网后重试");}
}
async function action(a,val,el){
 switch(a){
 case "close":closeModal();break;
 case "cover":$("coverInput").click();break;
 case "cover-view":
  if(!cover)$("coverInput").click();
  else modal("封面照片",'<img class="cover-preview" src="'+esc(cover)+'" alt="本机封面">'+btn("更换封面","cover","","primary full"));
  break;
 case "diet-pane":ui.diet=val;go("diet");break;
 case "settings":ui.settingsTool="";go("me");break;
 case "food-detail":foodDetail(val);break;
 case "food-log":{const food=S.foods.find(f=>f.id===val);if(food)addDialog("",food);break;}
 case "star-food":
  if(save(d=>{d.stars=d.stars.includes(val)?d.stars.filter(x=>x!==val):[...d.stars,val];},false))refreshLibrary();
  break;
 case "meal-pick":pickMeal(val);break;
 case "meal-more":
  $("mealPicker").hidden=!$("mealPicker").hidden;
  if(!$("mealPicker").hidden){$("mealSearch").value="";mealInput($("mealSearch"));$("mealSearch").focus();}
  break;
 case "meal-remove-food":context.draft=context.draft.filter(x=>x.key!==val);paintMeal();break;
 case "calc-picker":
  $("calcPicker").hidden=!$("calcPicker").hidden;
  if(!$("calcPicker").hidden)$("calcSearch").focus();
  break;
 case "calc-pick":setCalcFood(val);break;
 case "macro-target":{
  const target=goal(),amount=target&&target[val]-Core.aggregate(entries())[val];
  if(amount>0){closeModal();openTool("food",{mode:val,value:amount,id:{p:"mext-11220",f:"mext-14008",c:"rice-cooked"}[val]});}
  break;
 }
 case "workout-add":workoutForm();break;
 case "workout-edit":{const row=S.workouts.find(x=>x.id===val);if(row)workoutForm(row);break;}
 case "workout-delete-ask":modal("删除运动记录","<p>删除后将重新计算当日与每周统计。</p>"+btn("确认删除","workout-delete",val,"danger full"));break;
 case "workout-delete":
  if(save(d=>d.workouts=d.workouts.filter(x=>x.id!==val))){closeModal();toast("运动已删除");}
  break;
 case "week-prev":ui.week++;render();break;
 case "week-next":if(ui.week){ui.week--;render();}break;
 case "add":addDialog(val);break;
 case "edit":{const e=S.entries.find(e=>e.id===val);if(e)addDialog(e.meal,e.food,e.qty,e);break;}
 case "delete":{const old=S.entries.find(e=>e.id===val);if(!old)return;undo=clone(old);if(save(d=>d.entries=d.entries.filter(x=>x.id!==val))){$("undoBar").hidden=false;toast("已删除一条记录，可撤销");}break;}
 case "undo":if(undo&&save(d=>{if(!d.entries.some(e=>e.id===undo.id))d.entries.push(undo);})){undo=null;$("undoBar").hidden=true;}break;
 case "goal":goalDialog();break;
 case "preset":{const f=$("goalForm");f.elements.p.value=val==="cut"?130:120;f.elements.f.value=val==="cut"?50:60;f.elements.stage.value=val==="cut"?"cut":f.elements.stage.value==="gain"?"gain":"maintain";goalPreview();break;}
 case "weight":weightDialog(val);break;
 case "weight-delete":if(save(d=>d.weights=d.weights.filter(x=>x.date!==val)))closeModal();break;
 case "food-new":foodDialog();break;
 case "food-edit":foodDialog(val);break;
 case "meals":mealsDialog();break;
 case "meal-add":if($("mealRows").children.length<10){$("mealRows").insertAdjacentHTML("beforeend",mealRow());mealSum();}else toast("最多10个餐次");break;
 case "meal-remove":el.closest(".mealrow").remove();mealSum();break;
 case "tool":openTool(val);break;
 case "tool-record":if(currentToolFood&&currentToolQty>0)addDialog("",currentToolFood,currentToolQty);else toast("请先填写有效份量");break;
 case "rice-settings":{const v=Object.fromEntries(new FormData($("riceCalc")));try{const r={ratio:Core.num(v.ratio,.1,5),yield:Core.num(v.yield,1,6),go:Core.num(v.go,50,300),density:Core.num(v.density,.1,100)};if(save(d=>d.rice=r,false))toast("换算参数已保存");}catch(e){toast(e.message);}break;}
 case "metabolic-goal":goalDialog(Number(val));break;
 case "carb-goal":{const v=Object.fromEntries(new FormData($("carbCalc")));try{const t=Core.goal({...v,mode:"coefficient"});goalDialog(t.k);const f=$("goalForm");f.elements.p.value=t.p;f.elements.f.value=t.f;f.elements.c.value=t.c;goalPreview();}catch(e){toast(e.message);}break;}
 case "macro":macroDetail(val);break;
 case "trend-range":ui.trend=Number(val);render();break;
 case "ingredient-add":$("ingredientRows").insertAdjacentHTML("beforeend",ingredientRow());prepPreview();break;
 case "ingredient-remove":el.closest(".ingredient-row").remove();prepPreview();break;
 case "batch-record":{const b=S.batches.find(b=>b.id===val);if(b)addDialog("",b.food,b.weight/b.portions);break;}
 case "daily":dailyDialog();break;
 case "copy":{if(ui.day>Core.japanDay()){toast("未来日期只能做计划，不能记录实际摄入");break;}const a=Core.dayEntries(S,Core.shiftDay(ui.day,-1));if(!a.length){toast("昨天没有饮食记录");break;}modal("复制昨天的饮食",'<p>将新增 '+a.length+' 条记录到 '+ui.day+'。请确认这些食物今天确实吃了。</p>'+meta(Core.aggregate(a))+btn("确认今天也吃了这些","copy-confirm","","primary full"),{items:clone(a),date:ui.day});break;}
 case "copy-confirm":{const ctx=clone(context);if(save(d=>ctx.items.forEach(e=>d.entries.push(makeEntry(e.food,e.qty,ctx.date,e.meal))))){closeModal();toast("已复制并保存为新的记录");}break;}
 case "favorite-save":{const a=entries().filter(e=>e.meal===val);modal("收藏这餐组合",'<form id="favoriteForm">'+field("组合名称","name",mealName(val)+"组合",{type:"text",required:true,extra:'maxlength="120"'})+meta(Core.aggregate(a))+'<button class="btn primary full" type="submit">保存组合</button></form>',{items:a.map(e=>({food:e.food,qty:e.qty,displayQty:e.displayQty,displayUnit:e.displayUnit}))});break;}
 case "favorites":favoritesDialog();break;
 case "favorite-record":{const f=S.favorites.find(f=>f.id===val);if(f)addDialog("",null,null,null,f);break;}
 case "export":await exportData();break;
 case "export-raw":download(raw,"チョウの体重管理_原始数据.json","application/json");break;
 case "import":$("importInput").click();break;
 case "import-confirm":await confirmImport(el);break;
 case "download-html":await downloadHtml();break;
 case "update":if(location.protocol==="file:"){toast("独立文件请重新下载；网页版本可在线更新");break;}try{const reg=await navigator.serviceWorker?.getRegistration(new URL("./",location.href));if(reg){await reg.update();if(reg.waiting){$("updateBar").hidden=false;toast("新版本已就绪");}else toast("已检查更新；当前 v"+VERSION);}else toast("请联网后重新打开网页");}catch{toast("当前无法联网检查更新");}break;
 case "apply-update":{const reg=await navigator.serviceWorker?.getRegistration(new URL("./",location.href));if(reg?.waiting){window.chouUpdating=true;reg.waiting.postMessage({type:"SKIP_WAITING"});}else location.reload();break;}
 }
}
document.addEventListener("click",e=>{
 const tab=e.target.closest("[data-tab]");if(tab){if(tab.dataset.tab==="me")ui.settingsTool="";go(tab.dataset.tab);return;}
 const el=e.target.closest("[data-act]");if(el){e.preventDefault();const a=el.dataset.act;if(a==="tool"&&$("dialog").open)closeModal();Promise.resolve(action(a,el.dataset.val||"",el)).catch(err=>toast(err.message||"操作未完成"));}
});
function refreshForm(element){
 const form=element.closest("form");
 if(!form)return;
 if(form.id==="entryForm"){mealInput(element);return;}
 if(form.id==="workoutForm"){updateWorkout(element.name==="type");return;}
 ({riceCalc,foodCalc,carbCalc,prepForm:prepPreview,goalForm:goalPreview,mealsForm:mealSum}[form.id]||(()=>{}))();
}
document.addEventListener("input",e=>{
 const t=e.target;
 if(t.id==="librarySearch"){ui.query=t.value;refreshLibrary();}
 else if(t.id==="calcSearch")$("calcHits").innerHTML=foodList(t.value,"calc-pick","",true);
 else refreshForm(t);
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.id==="dateInput"){if(Core.validDay(t.value)){ui.day=t.value;render();}return;}
 if(t.id==="foodCategory"){ui.category=t.value;refreshLibrary();return;}
 if(t.id==="dayType"){save(d=>{d.daily[ui.day]={...d.daily[ui.day],type:t.value};},false);return;}
 if(t.id==="coverPosition"){save(d=>d.coverPosition=Number(t.value));return;}
 if(t.id==="coverInput"){setPhoto(t.files[0]);t.value="";return;}
 if(t.id==="importInput"){importFile(t.files[0]);t.value="";return;}
 if(t.tagName==="SELECT")refreshForm(t);
});
document.addEventListener("submit",e=>{
 const f=e.target;if(!f.matches("form"))return;e.preventDefault();const v=Object.fromEntries(new FormData(f));
 try{
 switch(f.id){
 case "entryForm":saveMeal(v);break;
 case "workoutForm":saveWorkout(v);break;
 case "goalForm":{const t=Core.goal(v);if(v.scope==="version"&&(!Core.validDay(v.from)||v.from<Core.japanDay()))throw Error("新方案生效日期不能早于今天");if(save(d=>{if(v.scope==="day")d.daily[ui.day]={...d.daily[ui.day],target:t};else {d.goals=d.goals.filter(g=>g.from!==v.from);d.goals.push({id:uuid(),from:v.from,target:t});d.goals.sort((a,b)=>a.from.localeCompare(b.from));}})){closeModal();toast("营养目标已保存");}break;}
 case "weightForm":{if(!Core.validDay(v.date)||v.date>Core.japanDay())throw Error("请选择今天或过去的日期");const w={date:v.date,w:Core.num(v.w,20,400),waist:Core.optional(v.waist,20,250),note:v.note.slice(0,200)};if(save(d=>{d.weights=d.weights.filter(x=>x.date!==w.date);d.weights.push(w);})){closeModal();toast("称重已保存");}break;}
 case "profileForm":case "metabolicProfile":{const p={w:Core.optional(v.w,20,400),h:Core.optional(v.h,100,230),age:Core.optional(v.age,18,100),sex:v.sex,pal:Core.num(v.pal,1,3),goalWeight:Core.optional(v.goalWeight,20,400)};if(save(d=>d.profile=p))toast("资料已保存，已有营养目标保持原数值");break;}
 case "foodForm":saveFood(v);break;
 case "mealsForm":{const fd=new FormData(f),ids=fd.getAll("id"),names=fd.getAll("name"),ratios=fd.getAll("ratio"),meals=ids.map((id,i)=>({id,name:String(names[i]).trim(),ratio:Core.num(ratios[i],0,100)}));if(save(d=>d.meals=meals)){closeModal();toast("餐次分配已保存");}break;}
 case "prepForm":{const b=prepData();if(!b.name)throw Error("请填写备餐名称");const id=uuid(),food=Core.scaledFood(b.name,b.n,b.weight,{id,batchId:id});if(save(d=>d.batches.push({id,name:b.name,weight:b.weight,portions:b.portions,food,ingredients:b.items,date:Core.japanDay()})))toast("整锅备餐已保存，尚未计入摄入");break;}
 case "dailyForm":{const d={water:Core.optional(v.water,0,50000),sleep:Core.optional(v.sleep,0,24),note:v.note.slice(0,300)};if(save(s=>s.daily[ui.day]={...s.daily[ui.day],...d})){closeModal();toast("日常记录已保存");}break;}
 case "favoriteForm":{const items=clone(context.items);if(!v.name.trim())throw Error("请填写组合名称");if(save(d=>d.favorites.push({id:uuid(),name:v.name.trim(),items}))){closeModal();toast("组合已收藏");}break;}
 }
 }catch(err){toast(err.message||"请检查输入");}
});
$("prevDay").addEventListener("click",()=>{ui.day=Core.shiftDay(ui.day,-1);render();});
$("nextDay").addEventListener("click",()=>{ui.day=Core.shiftDay(ui.day,1);render();});
$("todayBtn").addEventListener("click",()=>{ui.day=Core.japanDay();render();});
$("dialog").addEventListener("click",e=>{if(e.target===$("dialog")){const rect=$("dialog").getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeModal();}});
window.addEventListener("online",()=>{$("connection").textContent="本机保存";});
window.addEventListener("offline",()=>{$("connection").textContent="离线模式";});
$("connection").textContent=navigator.onLine===false?"离线模式":"本机保存";
window.addEventListener("storage",e=>{
 if(e.key===KEY&&e.newValue!==persisted){
  blocked=true;storageProblem="另一窗口更新了本机记录，请刷新页面。";
  $("storageAlert").hidden=false;$("storageAlert").textContent=storageProblem;
 }
});
$("dialog").addEventListener("cancel",()=>{context={};});
function resizeDialog(){document.documentElement.style.setProperty("--visible-height",(window.visualViewport?.height||innerHeight)+"px");}
window.visualViewport?.addEventListener("resize",resizeDialog);
window.addEventListener("resize",resizeDialog);
resizeDialog();
S=startState();
render();
const initialCover=S.coverKey;
photoRead(initialCover).then(data=>{if(data&&S.coverKey===initialCover){cover=data;render();}}).catch(()=>{});
if("serviceWorker" in navigator&&location.protocol!=="file:"){
 navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(reg=>{
  if(reg.waiting)$("updateBar").hidden=false;
  reg.addEventListener("updatefound",()=>{const worker=reg.installing;worker?.addEventListener("statechange",()=>{if(worker.state==="installed"&&reg.waiting&&navigator.serviceWorker.controller)$("updateBar").hidden=false;});});
 }).catch(()=>{});
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(window.chouUpdating)location.reload();});
}
window.ChouApp={version:VERSION,Core,getState:()=>clone(S)};
})(Core,InitialFoods);
