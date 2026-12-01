"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {execFileSync} = require("node:child_process");
const pw = require(process.env.CHOU_PLAYWRIGHT ||
  (process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ? path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,"playwright") : "playwright"));
const version = require("./version.json").version;
const repo = path.resolve(__dirname,"..");
const legacyHead = "445a2e57298b80ad6ae2319961dc911d32c8b642";
const scope = "/rice-calculator/chou/";
const image = "data:image/png;base64,"+fs.readFileSync(path.join(__dirname,"icon-180.png")).toString("base64");
const cachedLegacy = new Map();
const mime = {".html":"text/html; charset=utf-8",".js":"application/javascript",".png":"image/png",
  ".json":"application/json",".webmanifest":"application/manifest+json"};
let legacy = true, disconnected = false;
const server = http.createServer((request,response)=>{
  if(disconnected){response.destroy();return;}
  const pathname=decodeURI(new URL(request.url,"http://localhost").pathname);
  const file=pathname.startsWith(scope)?pathname.slice(scope.length)||"index.html":"";
  if(!file||file.includes("/")){response.writeHead(404).end();return;}
  try{
    if(legacy&&!cachedLegacy.has(file))cachedLegacy.set(file,execFileSync("git",["show",legacyHead+":chou/"+file],{cwd:repo}));
    const body=legacy?cachedLegacy.get(file):fs.readFileSync(path.join(__dirname,file));
    response.writeHead(200,{"Content-Type":mime[path.extname(file)],"Cache-Control":"no-cache"}).end(body);
  }catch{response.writeHead(404).end();}
});
const exact=(page,name)=>page.getByRole("button",{name,exact:true});
const click=(page,name)=>exact(page,name).click();
const nav=(page,name)=>page.getByRole("navigation").getByRole("button",{name,exact:true}).click();
const state=page=>page.evaluate(()=>window.ChouApp.getState());
const close=page=>click(page,"关闭弹窗");
const approx=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.000001,actual+" != "+expected);
const fill=(page,form,field,value)=>page.locator("#"+form+' [name="'+field+'"]').fill(value);
const choose=(page,form,field,value)=>page.locator("#"+form+' [name="'+field+'"]').selectOption(value);

async function main(){
  const engine=process.env.CHOU_BROWSER||"chromium";
  const executablePath=process.env.CHOU_BROWSER_EXECUTABLE;
  const browser=await pw[engine].launch({...(executablePath?{executablePath}:{}),...(engine==="chromium"?{args:["--no-sandbox"]}:{})});
  const context=await browser.newContext({...pw.devices["iPhone 13"],timezoneId:"Asia/Tokyo",acceptDownloads:true});
  const p=await context.newPage();
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on("pageerror",e=>{errors.push(String(e));console.error(e);});
  let tmp;
  try{
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    const url="http://127.0.0.1:"+server.address().port+scope;
    await p.goto(url+"?source=homescreen");
    assert.equal(await p.evaluate(()=>window.ChouApp.version),"1.0.0");
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:20000});
    const old=await p.evaluate(async cover=>{
      const {Core,getState}=window.ChouApp, d=getState(),today=Core.japanDay(),previous=Core.shiftDay(today,-1);
      const current=d.foods.find(f=>f.id==="rice-cooked"),food={...current};
      const nutrients=Core.nutrient(food,130);
      d.entries.push({id:"old-item",date:previous,meal:"dinner",mealName:"晚餐 / 练后",name:food.name,qty:130,unit:"g",food,nutrients});
      current.c=39;
      d.weights.push({date:previous,w:75,waist:80,note:"fixture"});
      d.goals.push({from:today,target:Core.goal({p:25,f:50,k:2200})});
      d.favorites.push({id:"old-fav",name:"练后晚餐",items:[{food,qty:130}]});
      const prep=Core.scaledFood("旧备餐",nutrients,130,{id:"old-prep",batchId:"old-prep"});
      d.batches.push({id:"old-prep",name:"旧备餐",food:prep,weight:130,portions:2});
      d.daily[previous]={water:1200,sleep:7,type:"rest"};
      d.rice.ratio=1.5;
      d.coverPosition=30;
      localStorage.setItem("chou.weight.v1",JSON.stringify(d));
      await new Promise((resolve,reject)=>{
        const q=indexedDB.open("chou-private-media",1);
        q.onupgradeneeded=()=>q.result.createObjectStore("media");
        q.onerror=()=>reject(q.error);
        q.onsuccess=()=>{
          const tx=q.result.transaction("media","readwrite");
          tx.objectStore("media").put(cover,"cover");
          tx.oncomplete=()=>{q.result.close();resolve();};
          tx.onabort=()=>reject(tx.error);
        };
      });
      await caches.open("rice-v2");
      return {d,today};
    },image);
    legacy=false;
    await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();});
    await click(p,"立即更新");
    await p.waitForFunction(v=>window.ChouApp?.version===v,version);
    await p.locator("#coverThumb img").waitFor();
    assert.equal(await p.locator("#coverThumb img").getAttribute("src"),image);
    assert.equal(await p.evaluate(()=>caches.has("rice-v2")),true);
    const migrated=await state(p);
    assert.equal(migrated.foods.length,46);
    assert.equal(migrated.foods.find(f=>f.id==="rice-cooked").c,39);
    for(const k of ["entries","weights","goals","favorites","batches","meals","daily","rice","coverPosition"])assert.deepEqual(migrated[k],old.d[k],k);
    await p.reload();
    assert.equal((await state(p)).foods.length,46);
    await click(p,"查看封面");
    await p.locator(".cover-preview").waitFor();
    await close(p);
    console.log("PASS old service worker upgrade, persisted history/settings/cover, independent cache");

    await p.locator('[data-act="macro"][data-val="p"]').click();
    await click(p,"按剩余蛋白质换算");
    const calc=await p.locator("#foodResult").innerText();
    assert.match(calc,/107.3/);assert.match(calc,/P 25g/);
    assert.equal((await state(p)).entries.length,1);
    await click(p,"整锅备餐");
    assert.match(await p.locator("main").innerText(),/旧备餐/);
    await click(p,"食品库");
    await p.locator("#librarySearch").fill("鸡腿");
    const chicken=await p.locator("#libraryHits .food-hit strong").allTextContents();
    assert.equal(chicken.length,6);
    assert.ok(chicken.some(x=>x.includes("水煮，去皮")));
    await p.locator("#librarySearch").fill("もも");
    assert.deepEqual(await p.locator("#libraryHits .food-hit strong").allTextContents(),chicken);
    await p.locator("#librarySearch").fill("鸡胸 生 去皮");
    await p.locator('[data-act="star-food"][data-val="mext-11220"]').click();
    await p.locator("#librarySearch").fill("");
    assert.match(await p.locator("#libraryHits").innerText(),/已收藏/);
    await click(p,"饮食记录");
    await p.locator('[data-act="add"][data-val="dinner"]').click();
    for(const [i,[query,id,qty]] of [["鸡胸 生 去皮","mext-11220","150"],["熟米饭","rice-cooked","100"],["食用油","mext-14008","10"]].entries()){
      if(i)await click(p,"继续添加食物");
      await p.locator("#mealSearch").fill(query);
      await p.locator('[data-act="meal-pick"][data-val="'+id+'"]').click();
      await p.locator('#mealRowsV2 [name="qty"]').last().fill(qty);
    }
    assert.match(await p.locator("#mealSummary").innerText(),/整餐合计 · 3 项/);
    assert.match(await p.locator("#mealSummary").innerText(),/402 kcal/);
    await p.evaluate(()=>{
      const b=document.querySelector('#entryForm [type="submit"]');
      b.click();b.click();
    });
    const logged=(await state(p)).entries.filter(e=>e.date===old.today);
    assert.equal(logged.length,3);
    approx(logged.reduce((a,e)=>a+e.nutrients.k,0),402.2);
    await click(p,"食品库");
    await p.locator("#librarySearch").fill("去皮鸡胸");
    await p.locator('[data-act="food-detail"][data-val="mext-11220"]').click();
    await click(p,"编辑食品");
    await fill(p,"foodForm","p","21");
    await click(p,"保存食品");
    assert.equal((await state(p)).foods.find(f=>f.id==="mext-11220").p,21);
    assert.deepEqual((await state(p)).entries.filter(e=>e.date===old.today),logged);
    await click(p,"饮食记录");
    await click(p,"常吃组合");
    await click(p,"调整用量并记录");
    await fill(p,"entryForm","qty","155");
    assert.match(await p.locator("#mealSummary").innerText(),/242 kcal/);
    await close(p);
    console.log("PASS bilingual search, food favorites, target conversion, atomic meal, intact snapshots, editable meal templates");

    await nav(p,"今日");
    const budget=await p.locator(".dash-amount").innerText();
    await click(p,"记运动");
    await fill(p,"workoutForm","minutes","30");
    await fill(p,"workoutForm","distance","5");
    await choose(p,"workoutForm","mode","met");
    assert.match(await p.locator("#workoutResult").innerText(),/6:00\/km/);
    assert.match(await p.locator("#workoutResult").innerText(),/约 327 kcal/);
    await click(p,"保存运动");
    await nav(p,"运动");
    await click(p,"修改");
    await choose(p,"workoutForm","mode","manual");
    await fill(p,"workoutForm","kcal","250");
    await choose(p,"workoutForm","manualSource","watch");
    await click(p,"保存运动");
    await click(p,"记运动");
    await choose(p,"workoutForm","type","strength");
    assert.equal(await p.locator("#workoutDistance").isVisible(),false);
    await fill(p,"workoutForm","minutes","40");
    await click(p,"保存运动");
    assert.deepEqual((await state(p)).workouts.map(s=>[s.type,s.kcal]),[["run",250],["strength",null]]);
    await nav(p,"趋势");
    const week=await p.locator(".week-stats").innerText();
    assert.match(week,/40 分钟/);assert.match(week,/30 分钟/);assert.match(week,/5 km/);
    assert.match(await p.locator("main").innerText(),/1 条未记录消耗/);
    await nav(p,"今日");
    assert.equal(await p.locator(".dash-amount").innerText(),budget);
    console.log("PASS 5-km pace and estimate, editable manual kcal, time-only strength session, weekly aggregates, fixed food budget");

    await nav(p,"我的");
    tmp=fs.mkdtempSync(path.join(os.tmpdir(),"chou-fixture-"));
    const download=p.waitForEvent("download");
    await click(p,"导出完整备份（含封面）");
    const dest=path.join(tmp,"backup.json");
    await (await download).saveAs(dest);
    const backup=JSON.parse(fs.readFileSync(dest));
    assert.equal(backup.cover,image);
    assert.equal(backup.state.workouts.length,2);
    const upload=obj=>p.locator("#importInput").setInputFiles({name:"data.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(obj))});
    await upload({app:"chou-weight",state:{}});
    await p.locator("#toast.show").filter({hasText:/备份格式/}).waitFor();
    assert.equal((await state(p)).workouts.length,2);
    await upload({app:"chou-weight",state:old.d,cover:image});
    await click(p,"确认替换并导入");
    await p.getByRole("dialog").waitFor({state:"hidden"});
    assert.equal((await state(p)).workouts.length,0);
    await upload(backup);
    await click(p,"确认替换并导入");
    await p.getByRole("dialog").waitFor({state:"hidden"});
    assert.equal((await state(p)).workouts.length,2);
    assert.equal(await p.locator("#coverThumb img").getAttribute("src"),image);
    console.log("PASS prior and current backups restore food/workout/photo, invalid input preserves records");

    const htmlDownload=p.waitForEvent("download");
    await click(p,"下载独立HTML文件");
    const tempHtml=path.join(tmp,"app.html");
    await (await htmlDownload).saveAs(tempHtml);
    const standalone=await context.newPage();
    await standalone.goto(pathToFileURL(tempHtml).href);
    await click(standalone,"算米饭");
    assert.match(await standalone.locator("#riceResult").innerText(),/预计熟米饭/);
    await standalone.close();
    await nav(p,"今日");
    for(const [width,height] of [[320,568],[390,750]]){
      await p.setViewportSize({width,height});
      const geometry=await p.evaluate(()=>({quick:document.querySelector(".quick-three").getBoundingClientRect().bottom,
        nav:document.querySelector(".nav").getBoundingClientRect().top,
        content:document.documentElement.scrollWidth,screen:window.innerWidth}));
      assert.ok(geometry.quick>0 && geometry.quick<geometry.nav,JSON.stringify(geometry));
      assert.ok(geometry.content<=geometry.screen,JSON.stringify(geometry));
    }
    if(process.env.CHOU_SCREENSHOT){await p.locator("#toast").evaluate(el=>el.classList.remove("show"));await p.screenshot({path:process.env.CHOU_SCREENSHOT});}
    await click(p,"记饮食");
    await p.setViewportSize({width:390,height:460});
    assert.ok((await p.locator("dialog").boundingBox()).height<460);
    await close(p);
    await p.setViewportSize({width:390,height:750});
    disconnected=true;
    if(engine==="chromium")await context.setOffline(true);
    await p.reload();
    await click(p,"算米饭");
    assert.match(await p.locator("#riceResult").innerText(),/预计熟米饭/);
    await click(p,"食品库");
    await p.locator("#librarySearch").fill("サバ");
    assert.equal(await p.locator("#libraryHits .food-hit").count(),3);
    await nav(p,"运动");
    await click(p,"记运动");
    await choose(p,"workoutForm","type","other");
    await fill(p,"workoutForm","minutes","12");
    await click(p,"保存运动");
    assert.equal((await state(p)).workouts.length,3);
    await p.reload();
    assert.equal((await state(p)).workouts.length,3);
    assert.deepEqual(errors,[]);
    console.log("PASS standalone download, narrow and shorter viewports, offline reopening/search/calculation/recording ("+engine+")");
  }finally{
    await browser.close();
    if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
    server.close();
  }
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
