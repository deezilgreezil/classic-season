const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('fs').readFileSync(__dirname+'/index.html','utf8');
function section(a,b){return html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))}
function setup(){
 const c={G:{score:[0,0],q:4,clock:20},CSA:{rival:()=>false,vol:()=>1,ch:()=>1,duck(){},onAnn(){c.events++}},events:0,
 AC:{currentTime:1,createBufferSource:()=>({start(){},stop(){},connect(){}}),createGain:()=>({gain:{},connect(){}})},ac:()=>true,MB(){},ANN:true,muted:false,VOEND:0,VOB:{big1:{duration:1},big2:{duration:1},td1:{duration:2}}};
 vm.runInNewContext(section('var booth={','function titleSplash'),c);return c;
}
test('all 95 recordings retained',()=>{
 const clips=Object.values(vm.runInNewContext('('+html.match(/^var VOD=(.*);$/m)[1]+')'));
 assert.equal(new Set(clips).size,95);
});
test('late drives and overtime',()=>{let c=setup();assert.equal(c.situation(c.G,0),'GO-AHEAD DRIVE');c.G.score=[3,7];assert.equal(c.situation(c.G,0),'POTENTIAL WINNING DRIVE');c.G.ot=true;assert.equal(c.situation(c.G,0),'OVERTIME')});
test('comeback winner and tie',()=>{let c=setup();c.G.score=[0,7];c.scored(1,7);c.G.score=[7,7];c.scored(0,7);assert.equal(c.finalStory(),'');c.G.score=[10,7];c.scored(0,3);assert.equal(c.finalStory(),'COMEBACK WIN')});
test('rivalry and decisive margin',()=>{let c=setup();c.CSA.rival=()=>true;c.G.q=3;assert.equal(c.situation(c.G,0),'RIVALRY GAME');c.G.score=[28,7];assert.equal(c.finalStory(),'BLOWOUT WIN')});
test('routine cooldown and alternate take',()=>{let c=setup(),ids=['big1','big2'],a=c.ann(ids);c.AC.currentTime=4;assert.equal(c.ann(ids),undefined);c.AC.currentTime=8;assert.notEqual(c.ann(ids),a)});
test('skip replay keeps original voice and avoids second stadium event',()=>{let c=setup();c.ann('td1');c.replayVoice({n:120});assert.equal(c.events,1);assert.equal(c.booth.active.length,2);c.stopCalls('replay');assert.equal(c.booth.active.length,1);c.resetBooth();assert.equal(c.VOEND,0)});
test('short replay and muted announcer',()=>{let c=setup();c.replayVoice({n:12});c.ANN=false;c.ann('td1');assert.equal(c.events,1);assert.equal(c.booth.active.length,0)});
test('uniform contrast fallback on both dark and bright kits',()=>{
 const c={THREE:{Color:class{constructor(h){this.r=this.g=this.b=parseInt(h.slice(1,3),16)/255}}}};
 vm.runInNewContext(section('function kitInk','/* ---------- ground'),c);
 assert.equal(c.kitInk('#111111','#121212'),'#ffffff');assert.equal(c.kitInk('#eeeeee','#ffffff'),'#080e1a');
});
test('stadium light wash restores the drawing state',()=>{
 let depth=0,gradients=0;
 const ctx={save(){depth++},restore(){depth--},beginPath(){},rect(){},clip(){},fillRect(){},createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){gradients++;return this.createLinearGradient()}};
 vm.runInNewContext(section('function stadiumWash','function buildWorld')+';stadiumWash(ctx,0,0,600,180)',{ctx});
 assert.equal(depth,0);assert.equal(gradients,3);
});
