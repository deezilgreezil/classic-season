const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('fs').readFileSync(__dirname+'/index.html','utf8');
const context={exports:{},module:{}};
vm.runInNewContext(html.split('\n').find(l=>l.startsWith('!function(t,e)')&&l.includes('WebGLRenderer')),context);
const THREE=context.exports;
const {Group,Vector3}=THREE;
const c={THREE};
vm.runInNewContext(html.slice(html.indexOf('var gripAxis='),html.indexOf('function poseReal(')),c);
function rig(){
 const inner=new Group(),real=new Group(),elbow=new Group(),hand=new Group(),ball=new Group();
 inner.add(real,ball);real.add(elbow);elbow.add(hand);hand.position.x=.4;
 return {inner,real,ball,rb:{LeftHand:{b:hand},LeftForeArm:{b:elbow}},arms:[null,{f:new Group()}]};
}
test('football follows forearm through turns and foot planting',()=>{
 const m=rig();m.inner.rotation.y=1.7;m.inner.position.x=27;
 for(let i=0;i<60;i++){
  m.real.position.y=Math.sin(i)*.32;m.real.rotation.z=i*.1;
  c.fitGrip(m,{});
  const wrist=m.inner.worldToLocal(m.rb.LeftHand.b.getWorldPosition(new Vector3()));
  const axis=new Vector3(1,0,0).applyQuaternion(m.ball.quaternion);
  assert.ok(axis.dot(new Vector3(Math.cos(i*.1),Math.sin(i*.1),0))>.999);
  assert.ok(Math.abs(wrist.distanceTo(m.ball.position)-Math.hypot(.145,.045))<1e-6);
 }
});
test('catch and throw shift to palm, low detail switches back cleanly',()=>{
 const m=rig();
 for(const p of [{thr:.3},{catchT:.2}]){c.fitGrip(m,p);assert.ok(Math.abs(m.ball.position.x-.475)<1e-6)}
 m.real.visible=false;c.fitGrip(m,{});assert.equal(m.ball.parent,m.arms[1].f);
 m.real.visible=true;c.fitGrip(m,{});assert.equal(m.ball.parent,m.inner);
});
