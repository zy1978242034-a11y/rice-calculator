const Exercise = (() => {
  const names = {run:"跑步", strength:"力量训练", walk:"快走 / 步行", bike:"骑行", other:"其他"};
  const speeds = {
    run: [[2.6,3.7,3.3,"12026"],[4,4.2,6.5,"12028"],[4.3,4.8,7.8,"12029"],[5,5.2,8.5,"12030"],
      [5.5,5.8,9,"12045"],[6,6.3,9.3,"12050"],[6.7,6.7,10.5,"12060"],[7,7,11,"12070"],
      [7.5,7.5,11.8,"12080"],[8,8,12,"12090"],[8.6,8.6,12.5,"12100"],[9,9,13,"12110"],
      [9.3,9.6,14.8,"12115"],[10,10,14.8,"12120"],[11,11,16.8,"12130"],[12,12,18.5,"12132"],
      [13,13,19.8,"12134"],[14,14,23,"12135"]],
    walk:[[1,1.99,2.3,"17151"],[2,2.4,2.8,"17152"],[2.5,2.5,3,"17170"],[2.8,3.4,3.8,"17190"],
      [3.5,3.9,4.8,"17200"],[4,4.4,5.5,"17220"],[4.5,4.9,7,"17230"],[5,5.5,8.5,"17231"]],
    bike:[[1,9.99,4,"01010"],[10,11.9,6.8,"01020"],[12,13.9,8,"01030"],
      [14,15.9,10,"01040"],[16,19,12,"01050"]]
  };
  const intensity = {
    strength:[["body","普通自重训练",3,"02056"],["normal","常规多动作负重（8–15次）",3.5,"02054"],
      ["squat","以深蹲／硬拉为主",5,"02052"],["hard","高强度举重",6,"02050"]],
    walk:[["slow","平地慢走",2.8,"17152"],["normal","平地中速步行",3.8,"17190"],["hard","平地快走",4.8,"17200"]],
    bike:[["slow","轻松骑行",4.3,"01015"],["normal","中等强度骑行",7,"01016"],["hard","高强度骑行",9,"01017"]]
  };
  const modes = {none:"仅记录训练",met:"MET 估算",manual:"手填主动消耗"};
  const source = {
    run:"https://pacompendium.com/running/",walk:"https://pacompendium.com/walking/",
    bike:"https://pacompendium.com/bicycling/",strength:"https://pacompendium.com/conditioning-exercise/"
  };
  const active = (met,kg,min) => (met-1)*3.5*kg*min/200;
  function weight(state,date) {
    const hit=state.weights.filter(w=>w.date<=date).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
    if(hit) return [hit.w,"称重 "+hit.date];
    if(state.profile.w!=null) return [state.profile.w,"身体资料参考值"];
    return [null,null];
  }
  function speedMatch(type,km,min) {
    const mph=km*60/min/1.609344;
    const bands=speeds[type];
    if(mph<bands[0][0] || mph>bands.at(-1)[1]) throw Error("速度超出估算范围。请核对运动类型或选择手填／仅记录。");
    const gap=band=>Math.max(band[0]-mph,mph-band[1],0);
    const [lo,hi,met,code]=bands.reduce((best,row)=>gap(row)<gap(best)?row:best);
    return {met,code,approximate:mph<lo||mph>hi};
  }
  function make(form,state,id,prior) {
    const {date,type,mode}=form;
    if(!Core.validDay(date)||date>Core.japanDay()) throw Error("请选择今天或过去的日期");
    if(!Object.hasOwn(names,type)||!Object.hasOwn(modes,mode)) throw Error("运动类型或消耗来源不正确");
    const minutes=Core.num(form.minutes,.1,1440);
    const distance=speeds[type]?Core.optional(form.distance,.001,500):null;
    const selected=intensity[type]?.find(row=>row[0]===form.intensity);
    const row={
      id,date,type,mode,minutes,distance,intensity:selected?.[0]||"",
      part:type==="strength"?String(form.part||"").trim().slice(0,50):"",
      note:String(form.note||"").trim().slice(0,250),kcal:null,calculation:null
    };
    if(mode==="manual"){
      row.kcal=Core.num(form.kcal,0,20000);
      row.manualSource=form.manualSource==="watch"?"watch":"other";
    } else if(mode==="met"){
      const manualWeight=Core.optional(form.kg,20,400);
      let [kg,weightSource]=weight(state,date);
      if(prior?.calculation && prior.date===date && form.reweight!=="yes"){
        ({kg,weightSource}=prior.calculation);
      }
      if(manualWeight!==null){kg=manualWeight;weightSource="手填体重";}
      kg=Core.optional(kg,20,400);
      if(kg===null) throw Error("缺少体重。可手填体重，或选择手填消耗／仅记录训练。");
      let match;
      if(distance!==null) match=speedMatch(type,distance,minutes);
      else if(selected) match={met:selected[2],code:selected[3],approximate:false};
      else throw Error("MET 估算需要跑步距离，或需要为其他支持的活动选择强度。");
      row.calculation={...match,kg,weightSource,method:distance===null?"intensity":"speed",edition:"2024 Adult Compendium"};
      row.kcal=active(match.met,kg,minutes);
    }
    return valid(row);
  }
  function valid(row){
    if(!row || typeof row.id!=="string" || !row.id || row.id.length>100 ||
      !Core.validDay(row.date)||!Object.hasOwn(names,row.type)||!Object.hasOwn(modes,row.mode)||
      typeof row.minutes!=="number"||typeof row.note!=="string"||row.note.length>250||
      typeof row.part!=="string"||row.part.length>50) throw Error("运动记录格式不正确");
    Core.num(row.minutes,.1,1440);
    if(row.distance!==null){
      if(!speeds[row.type]||typeof row.distance!=="number") throw Error("运动距离不正确");
      Core.num(row.distance,.001,500);
    }
    if(row.intensity!==""&&!intensity[row.type]?.some(r=>r[0]===row.intensity)) throw Error("运动强度不正确");
    if(row.mode==="none"){
      if(row.kcal!==null||row.calculation!==null) throw Error("仅记录训练的消耗必须留空");
    }else{
      if(!Number.isFinite(row.kcal)||row.kcal<0)throw Error("主动消耗数值不正确");
      if(row.mode==="manual"){
        if(!["watch","other"].includes(row.manualSource)||row.calculation!==null||row.kcal>20000) throw Error("手填消耗格式不正确");
      }else{
        const c=row.calculation;
        if(!c||!source[row.type]||!Number.isFinite(c.met)||!Number.isFinite(c.kg)||
          !/^\d{5}$/.test(c.code)||typeof c.weightSource!=="string"||c.weightSource.length>80||
          c.edition!=="2024 Adult Compendium"||typeof c.approximate!=="boolean"||
          c.method!==(row.distance===null?"intensity":"speed")) throw Error("运动估算依据不正确");
        Core.num(c.kg,20,400);
        Core.num(c.met,1.1,30);
        if(Math.abs(row.kcal-active(c.met,c.kg,row.minutes))>.001)throw Error("记录的消耗与估算依据不一致");
      }
    }
    return row;
  }
  function pace(km,min) {
    if(km===null)return null;
    const seconds=Math.round(min*60/km);
    return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  }
  function week(day){
    const d=new Date(day+"T12:00:00Z").getUTCDay();
    const start=Core.shiftDay(day,-((d+6)%7));
    return [start,Core.shiftDay(start,6)];
  }
  function stats(rows){
    const sum={estimated:0,manual:0,missing:0,known:0,estimates:0,run:0,runMin:0,km:null,noDistance:0,strength:0,strengthMin:0};
    for(const row of rows){
      if(row.mode==="none")sum.missing++;
      else {
        sum.known++;
        if(row.mode==="met"){sum.estimated+=row.kcal;sum.estimates++;}
        else sum.manual+=row.kcal;
      }
      if(row.type==="run"){
        sum.run++;sum.runMin+=row.minutes;
        if(row.distance===null)sum.noDistance++;else sum.km=(sum.km??0)+row.distance;
      }
      if(row.type==="strength"){sum.strength++;sum.strengthMin+=row.minutes;}
    }
    return sum;
  }
  return {names,speeds,intensity,modes,source,make,valid,pace,week,stats};
})();
