
function startState(){
  const fresh=()=>Data.migrate(Core.fresh(initialFoods),initialFoods);
  let candidate;
  try{
    persisted=localStorage.getItem(KEY);
    candidate=persisted??localStorage.getItem("chou.weight.v1");
  }catch{
    memoryOnly=true;
    storageProblem="浏览器没有开放本机存储。关闭前请导出备份。";
    return fresh();
  }
  if(candidate===null)return fresh();
  try{
    const value=Data.migrate(JSON.parse(candidate),initialFoods);
    const next=JSON.stringify(value);
    if(next!==persisted)localStorage.setItem(KEY,next);
    persisted=next;
    return value;
  }catch{
    raw=candidate;
    blocked=true;
    storageProblem="本机数据未能升级，原始记录仍在。可从「我的」导出原始数据。";
    return fresh();
  }
}
function storeState(state){
  if(blocked)throw Error("目前不能保存，请刷新或先导出原始数据。");
  Data.validate(state);
  if(!memoryOnly){
    if(localStorage.getItem(KEY)!==persisted){
      blocked=true;
      storageProblem="另一窗口更新了本机记录，请刷新页面。";
      $("storageAlert").textContent=storageProblem;
      $("storageAlert").hidden=false;
      throw Error(storageProblem);
    }
    const snapshot=JSON.stringify(state);
    localStorage.setItem(KEY,snapshot);
    persisted=snapshot;
  }
  S=state;
}
function save(mutator,rerender=true){
  try{
    const draft=clone(S);
    mutator(draft);
    storeState(draft);
    if(rerender)render();
    return true;
  }catch(error){
    toast(error.name==="QuotaExceededError"?"本机空间不足，请先导出备份。":error.message||"保存失败");
    return false;
  }
}
function picDb(){
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(Error("此浏览器限制照片保存"));return;}
    const q=indexedDB.open("chou-private-media",1);
    q.onupgradeneeded=()=>q.result.createObjectStore("media");
    q.onsuccess=()=>resolve(q.result);
    q.onerror=()=>reject(q.error);
  });
}
async function photoOperation(mode,callback){
  const db=await picDb();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction("media",mode), request=callback(tx.objectStore("media"));
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error||Error("无法保存封面"));
    });
  }finally{db.close();}
}
async function photoRead(key=S.coverKey){
  if(key===null)return "";
  return Data.cover(await photoOperation("readonly",o=>o.get(key)));
}
async function updateCover(photo,snapshot=null,confirm=()=>true){
  if(blocked)throw Error("目前不能保存，请刷新或先导出原始数据。");
  if(mediaBusy)throw Error("正在处理封面");
  mediaBusy=true;
  const nextKey=photo?"cover:v2:"+uuid():null;
  const remove=key=>photoOperation("readwrite",o=>o.delete(key)).catch(()=>{});
  let staged=false;
  try{
    if(nextKey){await photoOperation("readwrite",o=>o.put(photo,nextKey));staged=true;}
    if(!confirm())return false;
    const previous=S.coverKey;
    storeState({...(snapshot||S),coverKey:nextKey});
    cover=photo;
    staged=false;
    if(previous&&previous!=="cover")void remove(previous);
    return true;
  }finally{
    if(staged)await remove(nextKey);
    mediaBusy=false;
  }
}
function imageFrom(src){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(Error("无法读取封面图片"));
    img.src=src;
  });
}
async function setPhoto(file){
  if(!file)return;
  if(file.size>25*1024*1024){toast("请选择 25 MB 以内的图片。");return;}
  const url=URL.createObjectURL(file);
  try{
    const img=await imageFrom(url),ratio=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
    await updateCover(Data.cover(canvas.toDataURL("image/jpeg",.85)));
    closeModal();
    render();
    toast("封面已保存在本机");
  }catch(e){toast(e.message||"封面保存失败");}
  finally{URL.revokeObjectURL(url);}
}
async function exportData(){
  if(raw!==null){download(raw,"チョウの体重管理_原始数据.json","application/json");return;}
  const state={...clone(S),coverKey:null};
  let photo;
  try{photo=await photoRead(S.coverKey);}
  catch(e){if(S.coverKey!=="cover"||cover)throw Error("封面读取失败，请刷新后重试。");photo="";}
  const payload={app:"chou-weight",version:VERSION,exportedAt:new Date().toISOString(),state,cover:photo};
  download(JSON.stringify(payload,null,2),"チョウの体重管理_备份_"+Core.japanDay()+".json","application/json");
  toast("备份已生成，请保存到文件");
}
async function importFile(file){
  if(!file)return;
  try{
    if(file.size>25*1024*1024)throw Error("请选择 25 MB 以内的备份。");
    const payload=JSON.parse(await file.text());
    if(payload?.app!=="chou-weight")throw Error("请选择此 App 的备份文件。");
    const state=Data.migrate(payload.state,initialFoods),photo=Data.cover(payload.cover);
    if(photo)await imageFrom(photo);
    modal("确认导入备份",`<p>备份含 ${state.entries.length} 条饮食、${state.weights.length} 条体重、${state.workouts.length} 条运动记录。</p>
      <p>导入将替换本机记录。可先导出当前备份。</p>${btn("先导出当前备份","export","","plain full")}${btn("确认替换并导入","import-confirm","","primary full")}`,
      {restore:{state,photo}});
  }catch(e){toast(e instanceof SyntaxError?"备份文件不是有效的 JSON":e.message||"备份读取失败");}
}
async function confirmImport(button){
  const active=context;
  if(!active.restore||button.disabled)return;
  button.disabled=true;
  try{
    if(await updateCover(active.restore.photo,active.restore.state,()=>context===active)){
      closeModal();render();toast("备份已恢复");
    }
  }catch(e){toast(e.name==="QuotaExceededError"?"本机空间不足，原有记录已保留。":e.message||"导入未完成，原有记录已保留。");}
  finally{button.disabled=false;}
}
