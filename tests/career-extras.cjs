const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('playbook/extras.js','utf8');
function run(id, hz) {
  let frame, ball = { _kp: 11, y: 0 };
  const elements = {};
  const document = {readyState:'loading', addEventListener(){}, body:{appendChild(e){elements[e.id]=e;}}, getElementById(id){return elements[id];}, createElement(){return {style:{},getContext(){return {clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(){}};},addEventListener(){}};}};
  const w = {document, innerWidth:800,innerHeight:600, localStorage:{getItem(){return null;},setItem(){}},requestAnimationFrame(f){frame=f;},addEventListener(){},global:{_d01:74},_si(){return {a:ball};}};
  vm.runInNewContext(source,{window:w,document,console});
  w.QBExtras.start({id,home:false});
  // Boot installs the animation loop.
  document.readyState='complete';
  const bootDoc={...document,readyState:'complete'};
  // Reinitialize with a ready document to exercise the actual loop.
  bootDoc.createElement=()=>({style:{},addEventListener(){},getContext(){return {clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(){}};}});
  const x={...w,document:bootDoc,setInterval(){}};
  vm.runInNewContext(source,{window:x,document:bootDoc,console});
  x.QBExtras.start({id,home:false});
  for(let i=0;i<=hz;i++) frame(i*1000/hz);
  const y=ball.y;
  x.QBExtras.spot({kind:'pass',id:'p',name:'Slant',down:1,dist:10,gain:12,caught:true});
  assert.equal(x.QBExtras.summary().playStats.byPlay.p.n,1);
  assert.equal(x.QBExtras.summary().playStats.byPlay.p.ok,1);
  assert.equal(x.QBExtras.homeEdge(),0.35);
  x.QBExtras.stop(); assert.equal(x.QBExtras.wxSide,1); assert.equal(x.QBExtras.homeEdge(),0);
  return y;
}
let id;
for(let i=0;i<1000;i++){let h=2166136261;for(const c of String(i)+'|wx'){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}if((h>>>0)%1000>=550){id=String(i);break;}}
assert.ok(id);
const a=run(id,30), b=run(id,60), c=run(id,120);
assert.ok(Math.abs(a-b)<0.21 && Math.abs(b-c)<0.21, [a,b,c].join(','));
console.log('Weather frame-rate, stats, home edge and cleanup checks passed');
