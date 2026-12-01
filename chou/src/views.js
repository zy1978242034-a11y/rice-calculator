
function openTool(tool,config=null){
  ui.tool=tool;
  ui.calcFood=config;
  if(["carb","metabolic"].includes(tool)){
    ui.settingsTool=tool;
    go("me");
  }else{
    ui.diet="tools";
    go("diet");
  }
}
function go(tab){
  ui.tab=tab;
  render();
  window.scrollTo({top:0,behavior:"instant"});
}
function workoutRows(day){
  return S.workouts.filter(x=>x.date===day);
}
function workoutForm(record=null){
  const date=record?.date || (ui.day>Core.japanDay()?Core.japanDay():ui.day);
  modal(record?"修改运动":"记运动",`<form id="workoutForm">
    <div class="two-col">
      ${field("日期","date",date,{type:"date",required:true,extra:'max="'+Core.japanDay()+'"'})}
      ${select("运动类型","type",Object.entries(Exercise.names),record?.type||"run")}
      ${field("时长（分钟）","minutes",record?.minutes??"",{min:.1,max:1440,required:true})}
      <div id="workoutDistance">${field("距离（km，可空）","distance",record?.distance??"",{min:.001,max:500})}</div>
    </div>
    <div id="workoutIntensity"></div>
    <div id="workoutPart">${field("训练部位（可空）","part",record?.part??"",{type:"text",extra:'maxlength="50"',placeholder:"例如 腿、背、全身"})}</div>
    ${select("主动消耗来源","mode",Object.entries(Exercise.modes),record?.mode||"none")}
    <div id="workoutManual" hidden>
      <div class="two-col">
        ${field("该次主动消耗（kcal）","kcal",record?.mode==="manual"?record.kcal:"")}
        ${select("手填数值来源","manualSource",[["other","其他设备或手填"],["watch","Apple Watch 主动卡路里"]],record?.manualSource||"other")}
      </div>
      <p class="hint">填写该次训练的主动消耗。训练总消耗、全天消耗的口径不同。</p>
    </div>
    <div id="workoutMet" hidden>
      ${record?.calculation?select("体重来源","reweight",[["no","保留原估算使用的体重"],["yes","重新匹配训练日期"]],"no"):""}
      ${field("手动指定体重（kg，可空）","kg","",{min:20,max:400})}
      <p class="hint">默认匹配训练当天或之前最近的称重。跑步、步行和骑行按平路估算。</p>
    </div>
    ${field("备注（可空）","note",record?.note??"",{type:"text",extra:'maxlength="250"'})}
    <div class="calc-result" id="workoutResult" aria-live="polite"></div>
    <button class="btn primary full" type="submit">保存运动</button>
    ${record?btn("删除这条运动","workout-delete-ask",record.id,"danger plain full"):""}
  </form>`,{workout:record,id:record?.id||uuid()});
  updateWorkout(true);
}
function updateWorkout(typeChanged=false){
  const form=$("workoutForm");
  if(!form)return;
  const type=form.elements.type.value;
  if(typeChanged){
    const previous=form.elements.intensity?.value||context.workout?.intensity||"";
    const options=Exercise.intensity[type];
    $("workoutIntensity").innerHTML=options?select(type==="strength"?"训练形式或强度（可空）":"强度（未填距离时用于估算）",
      "intensity",[["","未选择"],...options.map(row=>row.slice(0,2))],previous):"";
    const met=form.elements.mode.querySelector('[value="met"]');
    met.disabled=!Object.hasOwn(Exercise.source,type);
    if(met.disabled&&form.elements.mode.value==="met")form.elements.mode.value="none";
  }
  const v=Object.fromEntries(new FormData(form));
  $("workoutDistance").hidden=!Exercise.speeds[type];
  $("workoutPart").hidden=type!=="strength";
  $("workoutManual").hidden=v.mode!=="manual";
  $("workoutMet").hidden=v.mode!=="met";
  const box=$("workoutResult");
  if(!v.minutes){box.textContent="填入时长后显示训练摘要。";return;}
  const safe=Exercise.speeds[type]&&Number(v.distance)>0&&Number(v.minutes)>0;
  const pace=safe?(type==="bike"?fmt(v.distance*60/v.minutes)+" km/h":Exercise.pace(Number(v.distance),Number(v.minutes))+"/km"):"";
  const head=pace?`<p><strong>${pace}</strong></p>`:"";
  try{
    const row=Exercise.make(v,S,context.id,context.workout);
    const c=row.calculation;
    box.innerHTML=head+(row.kcal===null?"主动消耗未记录":`<strong>主动消耗 ${c?"约 ":""}${fmt(row.kcal,0)} kcal</strong>`)+
      (c?`<p class="hint">${c.met} MET · ${fmt(c.kg)} kg · ${esc(c.weightSource)}${c.approximate?" · 匹配最接近的速度档位":""}</p>
      <a href="${Exercise.source[row.type]}" target="_blank" rel="noopener noreferrer">2024 成人活动 MET 表 · ${c.code}</a>`:"");
  }catch(e){box.innerHTML=head+`<p>${esc(e.message)}</p>`;}
}
function saveWorkout(v){
  if(!context.id||context.saving)return;
  const row=Exercise.make(v,S,context.id,context.workout);
  context.saving=true;
  const saved=save(d=>{
    const index=d.workouts.findIndex(x=>x.id===row.id);
    if(index<0)d.workouts.push(row);else d.workouts[index]=row;
  },false);
  if(saved){ui.day=row.date;closeModal();render();toast("运动已保存");}
  else context.saving=false;
}
function exerciseEnergy(sum){
  return sum.known?(sum.estimates?"约 ":"")+fmt(sum.manual+sum.estimated,0)+" kcal":"—";
}
function exerciseBreakdown(sum){
  return (sum.estimates?"MET 估算 "+fmt(sum.estimated,0)+" kcal · ":"")+
    (sum.known>sum.estimates?"手填 "+fmt(sum.manual,0)+" kcal · ":"")+sum.missing+" 条未记录消耗";
}
function exerciseRow(row,dated=false){
  const pace=row.type==="run"?Exercise.pace(row.distance,row.minutes):null;
  const sub=[dated?row.date:"",fmt(row.minutes)+" 分钟",row.distance!==null?fmt(row.distance,2)+" km":"",pace?pace+"/km":"",row.part].filter(Boolean);
  const source=row.mode==="met"?"MET 估算":row.mode==="manual"?(row.manualSource==="watch"?"Apple Watch 手填":"手填"):"未记录消耗";
  return `<article class="exercise-row">
    <div class="grow"><strong>${Exercise.names[row.type]}</strong><p>${esc(sub.join(" · "))}</p>${row.note?`<p>${esc(row.note)}</p>`:""}</div>
    <div class="exercise-right"><strong>${row.kcal===null?"—":(row.mode==="met"?"约 ":"")+fmt(row.kcal,0)+" kcal"}</strong>
    <small>${source}</small>${btn("修改","workout-edit",row.id,"tiny plain")}</div>
  </article>`;
}
function renderExercise(){
  const day=workoutRows(ui.day);
  const recent=S.workouts.filter(x=>x.date!==ui.day).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,15);
  const total=Exercise.stats(day);
  return `<div class="page-head"><div><h1>运动</h1><p>通过顶部日期查看当天训练。</p></div>${btn("记运动","workout-add","","primary")}</div>
  ${panel(ui.day===Core.japanDay()?"今日运动":ui.day+" 的运动",day.length?`
    <div class="inline-summary"><span>当日主动消耗</span><strong>${exerciseEnergy(total)}</strong></div>
    <p class="hint">${exerciseBreakdown(total)}</p>${day.map(x=>exerciseRow(x)).join("")}`:empty("当天未记录运动"))}
  ${panel("最近运动",recent.length?recent.map(x=>exerciseRow(x,true)).join(""):empty("没有其他日期的运动记录"))}`;
}
function workoutWeek(){
  const [from,to]=Exercise.week(Core.shiftDay(Core.japanDay(),-7*ui.week));
  const rows=S.workouts.filter(x=>x.date>=from&&x.date<=to);
  const s=Exercise.stats(rows);
  return panel("每周运动",`<div class="week-switch">
    ${btn("上一周","week-prev","","plain small")}<strong>${from.slice(5)} – ${to.slice(5)}</strong>
    <button type="button" class="btn plain small" data-act="week-next" ${ui.week?"":"disabled"}>下一周</button></div>
    <div class="two-col week-stats">
      <div><small>力量训练</small><strong>${s.strength?s.strength+" 次":"未记录"}</strong><span>${s.strength?fmt(s.strengthMin)+" 分钟":"—"}</span></div>
      <div><small>跑步</small><strong>${s.run?s.run+" 次":"未记录"}</strong><span>${s.run?fmt(s.runMin)+" 分钟":"—"}</span>
        ${s.run?`<span>${s.km===null?"未记录距离":fmt(s.km,2)+" km"+(s.noDistance?"（已知）":"")}</span>`:""}</div>
    </div>
    ${rows.length?`<p><strong>主动消耗 ${exerciseEnergy(s)}</strong></p><p class="hint">${exerciseBreakdown(s)}${s.noDistance?" · "+s.noDistance+" 条跑步未记录距离":""}</p>`:"<p class='hint'>本周未记录运动。</p>"}`);
}
function dashboardNutrition(){
  const t=goal(),n=Core.aggregate(entries());
  const delta=t?t.k-n.k:null;
  const percent=t?Math.round(n.k/t.k*100):0;
  return `<section class="card dashboard">
    <div class="dash-title"><h1>${ui.day===Core.japanDay()?"今日营养":"当日营养"}</h1>${btn(t?"调整目标":"设定目标","goal","","small")}</div>
    <div class="dash-energy">
      <div><span>${delta===null?"已记录热量":delta<0?"超出热量":"剩余热量"}</span>
        <strong class="dash-amount">${fmt(delta===null?n.k:Math.abs(delta),0)} <small>kcal</small></strong>
        <p>${entries().length?"已吃 "+fmt(n.k,0):"饮食未记录"} / ${t?fmt(t.k,0)+" kcal":"未设目标"}</p></div>
      <div class="dash-ring" style="--percentage:${Math.min(100,percent)}%" aria-label="热量进度 ${t?percent+'%':'未设目标'}">
        <div><b>${t?percent+"%":"—"}</b><small>热量进度</small></div></div>
    </div>
    <div class="dash-macros">${["p","f","c"].map(k=>{
      const d=t?t[k]-n[k]:null, progress=t?.[k]>0?Math.min(n[k]/t[k]*100,100):0;
      return `<button type="button" class="dash-macro ${k}" data-act="macro" data-val="${k}">
        <span><i></i>${labels[k]}</span>
        <div><b>${fmt(n[k])}</b> / ${fmt(t?.[k])} g</div>
        <span class="bar-track"><span style="width:${progress}%"></span></span>
        <small>${d===null?"未设目标":(d<0?"超出 ":"剩余 ")+fmt(Math.abs(d))+" g"}</small>
      </button>`;
    }).join("")}</div>
  </section>`;
}
function dashboardExercise(){
  const rows=workoutRows(ui.day),sum=Exercise.stats(rows);
  return `<section class="card exercise-home"><div><h2>运动</h2><p>${rows.length?[...new Set(rows.map(r=>Exercise.names[r.type]))].join("、")+" · "+rows.length+" 次":"未记录运动"}</p></div>
    <div><strong>${exerciseEnergy(sum)}</strong><small>${sum.missing?sum.missing+" 条消耗未知":"主动消耗"}</small></div></section>`;
}
function dietTop(){
  return `<div class="page-head"><h1>饮食</h1>${btn("记饮食","add","","primary")}</div>
    <div class="diet-nav" aria-label="饮食功能">${[["log","饮食记录"],["library","食品库"],["tools","备餐与换算"]].map(([id,t])=>`<button type="button" data-act="diet-pane" data-val="${id}" aria-pressed="${ui.diet===id}">${t}</button>`).join("")}</div>`;
}
function renderDiet(){
  return dietTop()+({log:renderDietLog,library:libraryView,tools:renderTools}[ui.diet]||renderDietLog)();
}
