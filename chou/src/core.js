const Core=(function makeCore() {
  const keys=["k","p","f","c","fiber","salt"];
  const finite=v=>typeof v==="number"&&Number.isFinite(v);
  function num(v,min=0,max=100000) {
    if(v===null||v===undefined||String(v).trim()==="") throw Error("请填写完整数值");
    const n=Number(v);if(!finite(n)||n<min||n>max) throw Error("数值应在 "+min+"～"+max+" 之间");return n;
  }
  function optional(v,min=0,max=100000){return v===null||v===undefined||String(v).trim()===""?null:num(v,min,max);}
  function validDay(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T12:00:00Z");return finite(+d)&&d.toISOString().slice(0,10)===s;}
  function shiftDay(s,n){if(!validDay(s))throw Error("日期不正确");const d=new Date(s+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
  function japanDay(){const p=new Intl.DateTimeFormat("en",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const g=t=>p.find(x=>x.type===t).value;return g("year")+"-"+g("month")+"-"+g("day");}
  function goal(input){
    const p=num(input.p,0,1000),f=num(input.f,0,1000);let c,k;
    if(input.mode==="grams"){c=num(input.c,0,3000);k=4*p+9*f+4*c;}
    else if(input.mode==="coefficient"){c=num(input.w,20,400)*num(input.coef,0,15);k=4*p+9*f+4*c;}
    else{k=num(input.k,1,20000);c=(k-4*p-9*f)/4;if(c<0)throw Error("蛋白质和脂肪已超过热量预算，请调整目标");}
    if(k<=0)throw Error("每日目标热量应大于0");return {k,p,f,c,mode:input.mode||"energy",stage:input.stage||"custom",note:String(input.note||"").slice(0,200)};
  }
  function nutrient(food,qty){
    qty=num(qty,0,100000);const b=num(food.base,0.0001,100000);const r=qty/b,o={};
    keys.forEach(k=>{if(food[k]===null||food[k]===undefined)o[k]=null;else o[k]=num(food[k],0,100000)*r;});
    if(o.k===null&&["p","f","c"].every(k=>finite(o[k])))o.k=4*o.p+9*o.f+4*o.c;
    return o;
  }
  function aggregate(items){
    const out={};keys.forEach(k=>out[k]=0);out.unknown={};keys.forEach(k=>out.unknown[k]=false);
    items.forEach(item=>{const n=item.nutrients||item;keys.forEach(k=>{if(finite(n[k]))out[k]+=n[k];else out.unknown[k]=true;});});return out;
  }
  function foodValid(f) {
    if(!f||typeof f!=="object"||typeof f.id!=="string"||!f.id||f.id.length>100||typeof f.name!=="string"||!f.name.trim()||f.name.length>120)throw Error("食品名称或ID不正确");
    if(f.url&&(!/^https:\/\//i.test(f.url)||String(f.url).length>2000))throw Error("食品来源网址须使用https");if(f.source!==undefined&&(typeof f.source!=="string"||f.source.length>500))throw Error("食品来源不正确");num(f.base,0.0001,100000);if(!["g","ml","份"].includes(f.unit))throw Error("食品单位不正确");
    ["p","f","c"].forEach(k=>num(f[k],0,100000));["k","fiber","salt"].forEach(k=>optional(f[k],0,100000));
    if(f.fiber!==null&&f.fiber!==undefined&&f.fiber>f.c+0.2)throw Error("膳食纤维不应大于总碳水，请核对标签");return f;
  }
  function scaledFood(name,n,total,extra={}) {
    num(total,0.01,100000);const o={id:"computed",name,base:100,unit:"g",source:"按食材计算，未计烹饪损失",updated:japanDay(),...extra};
    keys.forEach(k=>o[k]=n[k]===null||n[k]===undefined||n.unknown?.[k]?null:n[k]/total*100);return o;
  }
  function rice(input,raw,cooked) {
    if(raw.unit!=="g"||cooked.unit!=="g")throw Error("米饭换算使用以g为单位的生米与熟饭数据");const value=num(input.value,0,20000),ratio=num(input.ratio,0.1,5),yieldRatio=num(input.yield,1,6),go=num(input.go,50,300);
    let dry=null,wet=null,n,estimate=true,food;
    if(input.mode==="cooked"){
      wet=value;
      if(input.basis==="batch"){
        const bd=num(input.batchDry,0.1,20000),bw=num(input.batchCooked,0.1,100000);
        if(bw<bd)throw Error("请核对整锅生米和熟饭重量");
        dry=value*bd/bw;n=nutrient(raw,dry);food=scaledFood("米饭（本锅实测比例）",nutrient(raw,bd),bw);estimate=false;
      }else{
        const density=num(input.density,0.1,100);const fixed={...cooked,...nutrient(cooked,100),base:100,c:density};
        n=nutrient(fixed,value);food={...fixed,id:"computed",name:"米饭（熟饭营养表）"};estimate=false;
      }
    }else{
      dry=input.mode==="carb"?value/num(raw.c,0.01,100000)*num(raw.base,0.01,1000):value;
      wet=dry*yieldRatio;n=nutrient(raw,dry);food=wet>0?scaledFood("米饭（出饭率估算）",n,wet):{...cooked,id:"computed"};
    }
    return {dry,wet,water:dry!==null&&input.mode!=="cooked"?dry*ratio:null,go:dry===null?null:dry/go,n,food,estimate};
  }
  function rmr({w,h,age,sex,pal}){
    w=num(w,20,400);h=num(h,100,230);age=num(age,18,100);pal=num(pal,1,3);
    if(!["male","female"].includes(sex))throw Error("请选择公式参数");
    const rest=10*w+6.25*h-5*age+(sex==="male"?5:-161);return {rest,tdee:rest*pal};
  }
  function targetFor(state,day){
    if(state.daily[day]?.target)return state.daily[day].target;
    return state.goals.filter(g=>g.from<=day).sort((a,b)=>a.from.localeCompare(b.from)).at(-1)?.target||null;
  }
  function dayEntries(state,day){return state.entries.filter(e=>e.date===day);}
  function average(weights,end,n=7){
    const start=shiftDay(end,1-n),a=weights.filter(x=>x.date>=start&&x.date<=end);
    return a.length?{value:a.reduce((s,x)=>s+x.w,0)/a.length,count:a.length}:null;
  }
  function remaining(state,batch){return batch.weight-state.entries.filter(e=>e.batchId===batch.id).reduce((s,e)=>s+e.qty,0);}
  function fresh(foods){return {schema:1,profile:{w:null,h:null,age:null,sex:"",pal:1.55,goalWeight:null},goals:[],daily:{},entries:[],weights:[],foods:JSON.parse(JSON.stringify(foods)),meals:[{id:"breakfast",name:"早餐",ratio:25},{id:"lunch",name:"午餐",ratio:35},{id:"dinner",name:"晚餐 / 练后",ratio:40}],favorites:[],batches:[],rice:{ratio:1.4,yield:2.1,go:150,density:37.1},coverPosition:38};}
  function validate(s){
    if(!s||![1,2].includes(s.schema)||!s.profile||typeof s.daily!=="object"||!s.daily||Array.isArray(s.daily))throw Error("备份格式或版本不支持");
    for(const key of ["goals","entries","weights","foods","meals","favorites","batches"])if(!Array.isArray(s[key])||s[key].length>100000)throw Error("备份中的"+key+"不正确");
    s.foods.forEach(foodValid);
    const foodIds=s.foods.map(f=>f.id);if(new Set(foodIds).size!==foodIds.length)throw Error("食品ID重复");
    if(s.meals.length<1||s.meals.length>10||Math.abs(s.meals.reduce((a,m)=>a+num(m.ratio,0,100),0)-100)>0.01)throw Error("餐次比例合计必须为100%");
    const mealIds=new Set();s.meals.forEach(m=>{if(typeof m.id!=="string"||typeof m.name!=="string"||!m.name.trim()||m.name.length>40||mealIds.has(m.id))throw Error("餐次名称或ID不正确");mealIds.add(m.id);});
    const idset=new Set();
    s.entries.forEach(e=>{
      if(!e||typeof e.id!=="string"||!e.id||idset.has(e.id)||!validDay(e.date)||typeof e.name!=="string"||e.name.length>120||typeof e.meal!=="string")throw Error("饮食记录不正确");
      idset.add(e.id);num(e.qty,0.0001,100000);foodValid(e.food);
      if(e.food.unit!==e.unit)throw Error("记录单位不一致");
      const n=nutrient(e.food,e.qty);keys.forEach(k=>{if(n[k]===null&&e.nutrients[k]!==null||n[k]!==null&&(!finite(e.nutrients[k])||Math.abs(n[k]-e.nutrients[k])>0.001))throw Error("饮食记录营养数值不一致");});
    });
    const validTarget=t=>{if(!t||!["k","p","f","c"].every(k=>finite(t[k])&&t[k]>=0&&t[k]<=20000)||t.k<=0||Math.abs(t.k-4*t.p-9*t.f-4*t.c)>0.01)throw Error("营养目标不正确");};
    s.goals.forEach(g=>{if(!validDay(g.from))throw Error("目标日期不正确");validTarget(g.target);});
    Object.keys(s.daily).forEach(d=>{if(!validDay(d))throw Error("每日日期不正确");if(s.daily[d].target)validTarget(s.daily[d].target);});
    const weightDates=new Set();s.weights.forEach(x=>{if(!validDay(x.date)||weightDates.has(x.date))throw Error("体重日期不正确或重复");weightDates.add(x.date);num(x.w,20,400);optional(x.waist,20,250);});
    s.favorites.forEach(f=>{if(typeof f.name!=="string"||f.name.length>120||!Array.isArray(f.items)||f.items.length>1000)throw Error("常吃组合不正确");f.items.forEach(e=>{foodValid(e.food);num(e.qty,0.0001,100000);});});
    s.batches.forEach(b=>{foodValid(b.food);num(b.weight,0.01,100000);num(b.portions,1,1000);if(typeof b.id!=="string"||typeof b.name!=="string"||b.food.batchId!==b.id)throw Error("备餐信息不正确");});
    ["w","h","age","pal","goalWeight"].forEach(k=>optional(s.profile[k],0,1000));
    if(!s.rice)throw Error("缺少米饭设置");num(s.rice.ratio,0.1,5);num(s.rice.yield,1,6);num(s.rice.go,50,300);num(s.rice.density,0.1,100);
    num(s.coverPosition,0,100);return s;
  }
  return {keys,num,optional,validDay,shiftDay,japanDay,goal,nutrient,aggregate,foodValid,scaledFood,rice,rmr,targetFor,dayEntries,average,remaining,fresh,validate};
})();
