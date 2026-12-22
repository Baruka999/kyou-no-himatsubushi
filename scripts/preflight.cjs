'use strict';
// Run before publishing. Checks editorial data and immutable public routes,
// regenerates all static outputs, then executes the complete regression suite.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {build}=require('./build.cjs');
const {validate,selectDaily,jstKey}=require('../app.js');
const root=path.resolve(__dirname,'..');
const data=JSON.parse(fs.readFileSync(path.join(root,'data.js'),'utf8').trim().match(/^window\.HIMA_DATA\s*=\s*([\s\S]*);$/)[1]);
const now=new Date(),key=jstKey(now),errors=validate(data);
if(data.checked>key)errors.push('site checked date is in the future');
let previous;
try{previous=JSON.parse(cp.execFileSync('git',['show','HEAD:article-routes.json'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}));}
catch{previous=JSON.parse(fs.readFileSync(path.join(root,'article-routes.json'),'utf8'));}
const ids=new Set(data.items.map(i=>i.id));
for(const [id,route] of Object.entries(previous)){
 if(!ids.has(id)||route!=='articles/'+id+'/')errors.push('public route lost or changed: '+id+' '+route);
}
const current=selectDaily(data,now);
if(!current.hero)errors.push('no active universal recommendation today');
if(data.schedule[key]&&!current.scheduled)errors.push('today scheduled recommendation is invalid or expired');
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
console.log('Today: '+key+' / '+current.hero.title+' / '+(current.scheduled?'scheduled':'fallback'));
console.log(build({now}));
const tests=fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.test.cjs')).map(f=>path.join('tests',f));
const r=cp.spawnSync(process.execPath,['--test',...tests],{cwd:root,stdio:'inherit'});
process.exit(r.status===0?0:1);
