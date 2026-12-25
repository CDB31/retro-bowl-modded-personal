const assert=require('node:assert/strict');
const E=require('../qb-career/engine.js');
let steps=0,games=0,careers=0;
function ids(o,out=[]){if(typeof o==='string'){if(/^(mk:|commit:)/.test(o))out.push(o);return out;}if(!o||typeof o!=='object')return out;if(o.id&&!o.disabled)out.push(o.id);for(const k of Object.keys(o))ids(o[k],out);return out;}
for(let seed=1;seed<=40;seed++){
 const s=E.newState(seed); E.act(s,'create',{first:'Test',last:'QB',stars:1+seed%5}); E.act(s,'mk:skip');
 let completed=false;
 for(let n=0;n<1000;n++){
  const v=E.view(s,'career'), list=ids(v);
  for(const [tab] of E.tabs(s)){const view=E.view(s,tab);assert.ok(Array.isArray(view.blocks));assert.ok(Array.isArray(view.actions));}
  if((s.phase==='offseason'||s.phase==='portal')&&!s.queue.length){completed=true;break;}
  let a;
  if(s.queue.length) a=v.actions[0]?.id||list[0];
  else if(s.phase==='commit') a='commit:0';
  else if(s.phase==='portal') a=list.find(x=>x==='mk:sign')||list.find(x=>x.startsWith('mk:open:'))||list.find(x=>x==='mk:end')||list[0];
  else a=['scrim:sim','advance','sim','bye','next','spring:balanced','portal'].find(x=>list.includes(x))||list[0];
  assert.ok(a, 'stuck at '+s.phase+' seed '+seed);
  if(a==='sim')games++;
  E.act(s,a);steps++;
  assert.ok(Number.isFinite(s.energy));assert.ok(s.energy>=0&&s.energy<=100);
  const saved=JSON.parse(JSON.stringify(s));assert.equal(saved.phase,s.phase);
 }
 assert.ok(completed,'career did not reach offseason or portal: '+seed);careers++;
}
console.log('Career progression checks passed:',{careers,games,steps});
