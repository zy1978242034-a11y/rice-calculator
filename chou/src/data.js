const Data = (() => {
  const groups=["主食","鸡肉","猪肉","鱼类","蛋奶豆","蛋白粉与即食","油与调味","其他"];
  const unitLabels={g:"g",ml:"mL","份":"份",scoop:"勺"};
  const unitLabel=unit=>unitLabels[unit];
  function criterion(f){return f.unit==="份"&&f.base===1?"每份":"每 "+f.base+" "+unitLabel(f.unit);}
  function lookup(text) {
    return String(text||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  }
  function search(foods,query) {
    const tokens=lookup(query).trim().split(/\s+/).filter(Boolean);
    return foods.filter(f=>{
      const text=lookup([f.name,f.ja,f.aliases,f.category].join(" "));
      return tokens.every(t=>text.includes(t));
    });
  }
  function units(f){
    const choices=[[f.unit,unitLabel(f.unit)]];
    if(f.portion)choices.unshift(["份","份 · "+f.portion+" "+unitLabel(f.unit)+"/份"]);
    if(f.scoop)choices.push(["scoop","勺 · "+f.scoop+" g/勺"]);
    return choices;
  }
  function multiplier(f,unit){
    if(unit===f.unit)return 1;
    if(unit==="份"&&f.portion)return f.portion;
    if(unit==="scoop"&&f.unit==="g"&&f.scoop)return f.scoop;
    throw Error("此食物没有该计量单位的换算依据");
  }
  function quantity(f,n,unit,min=0){return Core.num(Core.num(n,min,100000)*multiplier(f,unit),min,100000);}
  function foodValid(f){
    Core.foodValid(f);
    for(const key of ["ja","aliases"]){
      if(f[key]!=null&&(typeof f[key]!=="string"||f[key].length>260))throw Error("食品搜索资料不正确");
    }
    if(f.category!=null&&!groups.includes(f.category))throw Error("食品类别不正确");
    if(f.portion!=null&&(typeof f.portion!=="number"||f.unit==="份"))throw Error("每份净重或容量不正确");
    if(f.scoop!=null&&(typeof f.scoop!=="number"||f.unit!=="g"))throw Error("勺必须按克换算");
    Core.optional(f.portion,.01,100000);Core.optional(f.scoop,.01,1000);
    return f;
  }
  function validate(state){
    Core.validate(state);
    if(state.schema!==2||!Array.isArray(state.workouts)||state.workouts.length>100000||
      !Array.isArray(state.stars)||state.stars.length>state.foods.length)throw Error("备份版本或记录结构不正确");
    state.foods.forEach(foodValid);
    const ids=new Set(state.foods.map(f=>f.id));
    if(new Set(state.stars).size!==state.stars.length||state.stars.some(id=>!ids.has(id)))throw Error("食品收藏不正确");
    const exerciseIds=new Set();
    for(const row of state.workouts){
      Exercise.valid(row);
      if(exerciseIds.has(row.id))throw Error("运动记录重复");
      exerciseIds.add(row.id);
    }
    const checkUsage=item=>{
      foodValid(item.food);
      if(item.displayUnit!==undefined && Math.abs(quantity(item.food,item.displayQty,item.displayUnit,.0001)-item.qty)>.001) {
        throw Error("食品历史记录的用量换算不一致");
      }
    };
    state.entries.forEach(checkUsage);
    state.favorites.forEach(f=>f.items.forEach(checkUsage));
    state.batches.forEach(b=>foodValid(b.food));
    if(state.coverKey!==null&&state.coverKey!=="cover"&&
      (typeof state.coverKey!=="string"||!/^cover:v2:[\w-]{1,100}$/.test(state.coverKey)))throw Error("封面索引不正确");
    return state;
  }
  function migrate(state,catalog){
    Core.validate(state);
    const missing=new Map(catalog.map(item=>[item.id,item]));
    const foods=state.foods.map(item=>{
      const reference=missing.get(item.id);
      missing.delete(item.id);
      if(!reference)return item;
      const {ja,aliases,category}=reference;
      return {...item,ja:item.ja??ja,aliases:item.aliases??aliases,category:item.category??category};
    }).concat([...missing.values()].map(item=>({...item})));
    const extension=state.schema===1?{workouts:[],stars:[],coverKey:"cover"}:{};
    return validate({...state,...extension,schema:2,foods});
  }
  function cover(value){
    if(value===""||value==null)return "";
    if(typeof value!=="string"||value.length>16_000_000||
      !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error("封面格式无效");
    return value;
  }
  return {groups,criterion,unitLabel,search,units,multiplier,quantity,foodValid,validate,migrate,cover};
})();
