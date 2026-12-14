const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
function section(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)}
function setup(){
 const ctx={G:{off:0,fxp:[],shake:0,pl:[[],[]],mode:'run'},TB:{act:false},MP:{gin:{x:-1,y:0}},
 speedOf:()=>64,fxOn:()=>false,inW:()=>[1,0],dirOf:t=>t?-1:1,LVL:2,FT:56,FB:214,
 dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp:(x,l,h)=>Math.max(l,Math.min(h,x))};
 vm.runInNewContext(section('function fieldBlend(','function addHeat(')+section('function radOf(','/* ===== special teams data')+
 section('function aiPursue(','function aiPlayer(')+section('function gMove(','function mpHostSend('),ctx);
 return ctx;
}
const player=(x,y,team=0)=>({x,y,team,vx:0,vy:0,pow:.6,stun:0,dive:0,tcd:0});
test('same response at 30, 60 and 120Hz, local and remote including turbo',()=>{
 for(const turbo of [true,false]){
  const ctx=setup();ctx.TB.act=ctx.MP.gtbAct=turbo;
  const speeds=[];
  for(const fps of [30,60,120]){
   const a=player(0,0),b=player(0,0);
   for(let i=0;i<fps/5;i++){ctx.ctrlMove(a,1/fps);ctx.gMove(b,1/fps)}
   assert.equal(a.vx,b.vx);speeds.push(a.vx);
  }
  assert.ok(Math.max(...speeds)-Math.min(...speeds)<1e-8);
 }
});
test('moving targets get a bounded lead, including direction changes',()=>{
 const {leadTime}=setup();
 assert.equal(leadTime(60,0,20,0,80,2),1);
 assert.equal(leadTime(60,0,-20,0,80,2),.6);
 assert.equal(leadTime(200,0,90,0,60,.65),.65);
 assert.equal(leadTime(0,0,0,0,60,.65),0);
});
test('ineligible catches and assists are excluded',()=>{
 const {eligibleCatch,tackleReady}=setup(),qb=player(1,1),p=player(2,2);
 assert.ok(!eligibleCatch(qb,qb)&&eligibleCatch(p,qb));
 for(const key of ['stun','lying']){const d={...p,[key]:1};assert.ok(!eligibleCatch(d,qb)&&!tackleReady(d))}
 assert.ok(!tackleReady({...p,tcd:.2})&&tackleReady(p));
});
test('coincident bodies separate along their closing axis without adding momentum',()=>{
 const ctx=setup(),a=player(80,100),b=player(80,100,1);a.vy=9;b.vy=-9;
 ctx.collide([a,b]);assert.equal(a.x,b.x);assert.ok(Math.abs(b.y-a.y-10.4)<1e-7);
 assert.equal(a.vy,0);assert.equal(b.vy,0);
});
test('linemen hold ground and ghost carriers pass through',()=>{
 const ctx=setup(),a=player(80,100),b=player(89,100,1);a.big=true;
 ctx.collide([a,b]);assert.ok(80-a.x<b.x-89);
 ctx.G.carrier=a;ctx.fxOn=(_,k)=>k==='ghost';a.x=80;b.x=85;
 ctx.collide([a,b]);assert.equal(b.x,85);
});
test('pursuit responds to a cut and keeps its aim inside the sideline',()=>{
 const ctx=setup(),a=player(100,195,1),b=player(132,201);ctx.G.pl[1]=[a];
 let target;ctx.steer=(p,x,y)=>target={x,y};
 b.vy=50;ctx.aiPursue(a,b,1/60);assert.equal(target.y,206);
 b.vy=-50;ctx.aiPursue(a,b,1/60);assert.ok(target.y<201);
});

test('scoreboard shows the final second until time expires',()=>{
 const clock=vm.runInNewContext(section('function fieldClock(','function drawHUD(')+'fieldClock');
 assert.deepEqual([60,59.99,9.5,.05,0,-.1].map(clock),['1:00','1:00','0:10','0:01','0:00','0:00']);
});
function band(){
 const c={RY:{on:true,ck:'old',notes:[],combo:0,best:0,max:0,score:0},HTT:45,paused:false,G:{htShow:true},
 clock:()=>({key:'new',now:0,b0:0,bpm:120,src:'a'}),lat:()=>0,nowOf:()=>0,segOf:()=>4,hsh:()=>.7};
 vm.runInNewContext(section(' function spawn(t){var c=clock();',' /* ---------- drawing (2D canvas'),c);
 return c;
}
test('band change removes impossible notes without forgiving a miss',()=>{
 const c=band();Object.assign(c.RY,{notes:[{hit:2},{hit:-1},{hit:0}],max:9,score:3});
 c.spawn(43);
 assert.equal(c.RY.max,6);assert.equal(c.hype(),.5);
 c.spawn(43);assert.equal(c.RY.max,6);
});
test('final notes have a full hit window and results lock scoring',()=>{
 const c=band();c.spawn(42);
 assert.ok(c.RY.notes.length>0);
 assert.ok(c.RY.notes.every(n=>42+n.tn+.16<=42.8));
 c.paused=true;c.judge(2);assert.equal(c.RY.score,0);
 c.paused=false;c.judge(2);assert.equal(c.RY.score,3);
 c.RY.res={};c.judge(2);assert.equal(c.RY.combo,1);
});
