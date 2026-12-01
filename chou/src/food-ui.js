
function foodList(query,act,group="",priority=false){
  const found=Data.search(S.foods,query).filter(f=>!group||(f.category||"其他")===group);
  if(!found.length)return '<p class="hint">未找到匹配食品。</p>';
  const recent=priority&&!query.trim()&&!group
    ? [...new Set(S.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>e.food.id))].slice(0,6)
    : [];
  const favorites=priority&&!query.trim()&&!group ? S.stars.filter(id=>!recent.includes(id)) : [];
  const groups=[
    ["最近使用",recent.flatMap(id=>found.filter(f=>f.id===id))],
    ["已收藏",favorites.flatMap(id=>found.filter(f=>f.id===id))],
    ["",found.filter(f=>!recent.includes(f.id)&&!favorites.includes(f.id))]
  ];
  return groups.map(([label,foods])=>(label&&foods.length?`<h3 class="list-kicker">${label}</h3>`:"")+foods.map(f=>{
    const starred=S.stars.includes(f.id);
    return `<div class="food-line">
      <button type="button" class="food-hit" data-act="${act}" data-val="${esc(f.id)}">
        <strong>${esc(f.name)}</strong><small>${esc([f.ja,Data.criterion(f),fmt(Core.nutrient(f,f.base).k,1)+" kcal"].filter(Boolean).join(" · "))}</small>
      </button>
      ${act==="food-detail"?`<button type="button" class="star" aria-label="${starred?"取消收藏":"收藏"} ${esc(f.name)}" aria-pressed="${starred}" data-act="star-food" data-val="${esc(f.id)}">${starred?"★":"☆"}</button>`:""}
    </div>`;
  }).join("")).join("");
}
function searchBox(id,listId,action,value="",group="",scroll=true){
  return `<label class="search-box"><span>搜索食品</span><input id="${id}" type="search" value="${esc(value)}" placeholder="中文或日文，例如 鸡腿 / もも" autocomplete="off" enterkeyhint="search"></label>
    <div class="${scroll?"search-list":""}" id="${listId}">${foodList(value,action,group,true)}</div>`;
}
function libraryView(){
  return panel("食品库",`<div class="toolbar">${btn("添加自定义食品","food-new","","primary small")}</div>
    <label class="short-field">类别<select id="foodCategory"><option value="">全部 ${S.foods.length} 项</option>
    ${Data.groups.map(g=>`<option ${g===ui.category?"selected":""}>${g}</option>`).join("")}</select></label>
    ${searchBox("librarySearch","libraryHits","food-detail",ui.query,ui.category,false)}`);
}
function foodDetail(id){
  const f=S.foods.find(x=>x.id===id);
  if(!f)return;
  const n=Core.nutrient(f,f.base);
  modal(esc(f.name),`<p>${esc(f.ja||"")}</p><div class="calc-result"><strong>${Data.criterion(f)}</strong>${meta(n)}
    <p>纤维 ${n.fiber===null?"未知":fmt(n.fiber)+" g"} · 食盐相当量 ${n.salt===null?"未知":fmt(n.salt,2)+" g"}</p>
    ${f.energyEstimated||f.k===null?'<p class="hint">热量由三大营养素估算。</p>':""}</div>
    <p class="hint">${esc(f.source||"自定义")}${f.portion?" · 每份 "+fmt(f.portion)+" "+Data.unitLabel(f.unit):""}</p>
    ${f.url?`<p><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">查看数据来源</a></p>`:""}
    ${btn("记这项食物","food-log",id,"primary full")}${btn("编辑食品","food-edit",id,"plain full")}`);
}
function refreshLibrary(){
  const results=$("libraryHits");
  if(results)results.innerHTML=foodList(ui.query,"food-detail",ui.category,true);
}

function addDialog(meal="",food=null,qty=null,edit=null,favorite=null){
  const items=favorite?.items || (food?[{food,qty:qty??(food.portion?1:food.base),
    displayQty:edit?.displayQty??(qty===null&&food.portion?1:undefined),
    displayUnit:edit?.displayUnit??(qty===null&&food.portion?"份":undefined)}]:[]);
  const draft=items.map(item=>({key:uuid(),food:clone(item.food),quantity:item.displayQty??item.qty,unit:item.displayUnit??item.food.unit}));
  const date=edit?.date || (ui.day>Core.japanDay()?Core.japanDay():ui.day);
  const mealId=meal||edit?.meal||S.meals.find(m=>m.id==="dinner")?.id||S.meals[0].id;
  modal(edit?"修改饮食记录":"记一餐",`<form id="entryForm">
    <div class="two-col">${field("日期","date",date,{type:"date",required:true,extra:'max="'+Core.japanDay()+'"'})}${select("餐次","meal",mealOptions(mealId),mealId)}</div>
    <section id="mealPicker" ${draft.length?"hidden":""}>${searchBox("mealSearch","mealHits","meal-pick")}</section>
    <div id="mealRowsV2"></div>
    ${edit?"":btn("继续添加食物","meal-more","","full plain")}
    <div class="submit-strip"><div id="mealSummary" aria-live="polite"></div>
      <button class="btn primary full" type="submit">${edit?"保存修改":"确认已吃，保存整餐"}</button></div>
  </form>`,{draft,editId:edit?.id,saving:false});
  paintMeal();
  if(!draft.length)$("mealSearch").focus({preventScroll:true});
}
function paintMeal(){
  $("mealRowsV2").innerHTML=context.draft.map(row=>`
    <div class="meal-draft" data-draft="${row.key}">
      <div class="draft-title"><strong>${esc(row.food.name)}</strong>${context.editId?"":btn("移除","meal-remove-food",row.key,"tiny plain")}</div>
      <div class="two-col">
        ${field("实际用量","qty",row.quantity,{id:"qty-"+row.key,required:true,min:.0001})}
        ${select("单位","unit",Data.units(row.food),row.unit)}
      </div><div class="draft-nutrition"></div>
    </div>`).join("");
  refreshMeal();
}
function refreshMeal(){
  const numbers=[];
  for(const row of context.draft){
    const output=$("qty-"+row.key).closest("[data-draft]").querySelector(".draft-nutrition");
    try {
      const n=Core.nutrient(row.food,Data.quantity(row.food,row.quantity,row.unit,.0001));
      numbers.push(n);
      output.innerHTML=meta(n)+(row.food.energyEstimated||row.food.k===null?'<small>热量为估算值</small>':"");
    }catch{output.textContent="请填写大于 0 的用量";}
  }
  $("mealSummary").innerHTML=numbers.length
    ? `<strong>整餐合计 · ${numbers.length} 项${numbers.length<context.draft.length?"（已填写）":""}</strong>${meta(Core.aggregate(numbers))}`
    : '<p class="hint">选择食物并填入实际吃的用量。</p>';
  $("entryForm").querySelector('[type="submit"]').disabled=
    context.saving||!context.draft.length||numbers.length!==context.draft.length;
}
function mealInput(input){
  if(input.id==="mealSearch"){$("mealHits").innerHTML=foodList(input.value,"meal-pick","",true);return;}
  const block=input.closest("[data-draft]");
  const row=block&&context.draft.find(item=>item.key===block.dataset.draft);
  if(!row)return;
  if(input.name==="qty")row.quantity=input.value;
  if(input.name==="unit"&&row.unit!==input.value){
    try{row.quantity=Number((Data.quantity(row.food,row.quantity,row.unit)/Data.multiplier(row.food,input.value)).toPrecision(12));}
    catch{ /* Leave empty or invalid input for correction. */ }
    row.unit=input.value;
    $("qty-"+row.key).value=row.quantity;
  }
  refreshMeal();
}
function pickMeal(id){
  const food=S.foods.find(f=>f.id===id);
  if(!food)return;
  const key=uuid();
  context.draft.push({key,food:clone(food),quantity:food.portion?1:food.base,unit:food.portion?"份":food.unit});
  $("mealPicker").hidden=true;
  paintMeal();
  $("qty-"+key).focus();
}
function saveMeal(form){
  if(!context.draft?.length||context.saving)return;
  const {editId,draft}=context;
  const rows=draft.map(item=>{
    const qty=Data.quantity(item.food,item.quantity,item.unit,.0001);
    return {...makeEntry(item.food,qty,form.date,form.meal,editId||item.key),
      displayQty:Number(item.quantity),displayUnit:item.unit};
  });
  context.saving=true;
  refreshMeal();
  const saved=save(state=>{
    if(editId)state.entries=state.entries.map(x=>x.id===editId?rows[0]:x);
    else {
      const ids=new Set(state.entries.map(x=>x.id));
      if(rows.some(x=>ids.has(x.id)))throw Error("这顿饭已经保存。");
      state.entries.push(...rows);
    }
  });
  if(saved){ui.day=form.date;closeModal();render();toast(editId?"已更新饮食记录":"整餐已保存");}
  else {context.saving=false;refreshMeal();}
}

function macroDetail(key){
  if(!goal()){goalDialog();return;}
  const n=Core.aggregate(entries())[key],t=goal()[key],remaining=t-n;
  const foods=entries().filter(e=>e.nutrients[key]>0).sort((a,b)=>b.nutrients[key]-a.nutrients[key]);
  modal(labels[key]+"明细",`<div class="calc-result">
    <strong>${remaining<0?"超出":"剩余"} ${fmt(Math.abs(remaining))} g</strong><p>已吃 ${fmt(n)} / ${fmt(t)} g</p></div>
    ${remaining>0?btn("按剩余"+labels[key]+"换算","macro-target",key,"primary full"):""}
    ${foods.length?foods.map(e=>`<p>${esc(e.food.name)} · ${fmt(e.nutrients[key])} g</p>`).join(""):'<p>尚未记录对应摄入。</p>'}`);
}
function foodView(){
  const config=ui.calcFood||{};
  const food=S.foods.find(x=>x.id===(config.id||"oats"))||S.foods[0];
  return panel("食材与燕麦换算",`<form id="foodCalc">
    <input type="hidden" name="food" value="${esc(food.id)}">
    <div class="draft-title"><strong id="calcFoodName">${esc(food.name)}</strong>${btn("更换食材","calc-picker","","small plain")}</div>
    <div id="calcPicker" hidden>${searchBox("calcSearch","calcHits","calc-pick")}</div>
    ${select("换算方向","mode",[["weight","按食物用量算营养"],["p","达到多少克蛋白质"],["c","达到多少克碳水"],["f","达到多少克脂肪"]],config.mode||"weight")}
    <div class="two-col">
      ${field("输入数值","value",config.value??food.base,{required:true})}
      <div id="calcUnit">${select("食物单位","unit",Data.units(food),food.unit)}</div>
    </div>
    <div class="calc-result" id="foodResult" aria-live="polite"></div>
    ${btn("以此用量准备记录","tool-record","","primary full")}
    <p class="hint">煮燕麦按干料营养计算。若按熟重分装，将食材和成品总重填入「整锅备餐」。</p>
  </form>`);
}
function foodCalc(){
  const f=$("foodCalc");
  if(!f)return;
  currentToolFood=null;
  const {food:id,mode,value,unit}=Object.fromEntries(new FormData(f));
  const food=S.foods.find(x=>x.id===id);
  f.elements.value.closest("label").querySelector("span").textContent=mode==="weight"?"食物用量":labels[mode]+"目标（g）";
  try{
    if(mode!=="weight"&&!(food[mode]>0))throw Error("此食物的"+labels[mode]+"含量为 0。");
    const qty=mode==="weight"?Data.quantity(food,value,unit):Core.num(Core.num(value,0,20000)*food.base/food[mode],0,100000);
    const n=Core.nutrient(food,qty);
    currentToolFood=food;
    currentToolQty=qty;
    $("foodResult").innerHTML=`<div class="result-amount">${fmt(qty/Data.multiplier(food,unit))}<small> ${Data.unitLabel(unit)}</small></div>${meta(n)}
      <p class="hint">${esc(food.source||"自定义食品")}${food.energyEstimated||food.k===null?" · 热量为估算":""}</p>`;
  }catch(error){$("foodResult").textContent=error.message;}
}
function setCalcFood(id){
  const food=S.foods.find(x=>x.id===id),form=$("foodCalc");
  if(!food||!form)return;
  form.elements.food.value=id;
  $("calcFoodName").textContent=food.name;
  $("calcUnit").innerHTML=select("食物单位","unit",Data.units(food),food.unit);
  $("calcPicker").hidden=true;
  ui.calcFood={...ui.calcFood,id};
  foodCalc();
}
