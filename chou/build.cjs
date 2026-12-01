"use strict";
const fs=require("node:fs"),path=require("node:path");
const base=__dirname;
const read=f=>fs.readFileSync(path.join(base,f),"utf8");
const src=f=>read("src/"+f);
const {version}=JSON.parse(read("version.json"));
const code=[
  "const APP_VERSION = "+JSON.stringify(version)+";",
  "const InitialFoods = "+src("catalog.json").trim()+";",
  ...["core.js","exercise.js","data.js"].map(src),
  src("app.js").replace("// MODULES",()=>["storage.js","food-ui.js","views.js"].map(src).join("\n"))
].join("\n");
const html=src("template.html").replace("%%VERSION%%",version)
  .replace("%%CSS%%",()=>[src("base.css"),src("mobile.css")].join("\n"))
  .replace("%%JS%%",()=>code.replace(/<\/script/gi,"<\\/script"));
const worker=src("worker.js").replace("%%VERSION%%",version);
new Function(code);new Function(worker);
for(const [filename,contents] of [["index.html",html],["チョウの体重管理.html",html],["sw.js",worker]]){
  if(process.argv.includes("--check")){
    if(read(filename)!==contents)throw Error(filename+" needs to be regenerated");
  }else fs.writeFileSync(path.join(base,filename),contents);
}
