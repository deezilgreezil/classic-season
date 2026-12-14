const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('fs').readFileSync(__dirname+'/index.html','utf8');
const context={exports:{},module:{}};
vm.runInNewContext(html.split('\n').find(l=>l.startsWith('!function(t,e)')&&l.includes('WebGLRenderer')),context);
const THREE=context.exports;
function section(a,b){
 const i=html.indexOf(a),j=html.indexOf(b,i);
 assert.ok(i>=0&&j>i,a);
 return html.slice(i,j);
}
function scene(){
 const g={addColorStop(){}},ctx={createLinearGradient:()=>g,fillRect(){},fillText(){}};
 const c={THREE,sc:new THREE.Scene(),document:{createElement:()=>({getContext:()=>ctx})},
  skyLight:new THREE.HemisphereLight(),dl:new THREE.DirectionalLight(),rim:new THREE.DirectionalLight(),
  texOf:cv=>new THREE.CanvasTexture(cv),G:{t:[{name:'A',color:'#ff0011',acc:'#ffcc00'},{name:'B',color:'#111111',acc:'#ffffff'}]},
  skyMode:0,Q:{name:'low'},FDT:1/60,gkey:'A',cx:0,cy:0,X3:x=>x,Z3:y=>y};
 c.sc.fog=new THREE.Fog(0);
 vm.runInNewContext(section('function kitInk','/* paint field */'),c);
 return c;
}
test('rain scales to quality, clears on halftime and restores night lighting',()=>{
 const c=scene();c.skyMode=2;c.atmosphere();assert.equal(c.rainGeo.drawRange.count,192);
 c.Q.name='high';c.atmosphere();assert.equal(c.rainGeo.drawRange.count,840);
 assert.ok(c.rainData.every(Number.isFinite));c.G.htShow=1;c.atmosphere();assert.equal(c.rain.visible,false);
 c.skyMode=1;c.atmosphere();assert.equal(c.dl.position.y,16);
 c.G.htShow=0;c.skyMode=0;c.atmosphere();assert.equal(c.rain.visible,false);assert.equal(c.sc.fog.near,70);
});
test('sideline squads stay in one batch and respect halftime',()=>{
 const c=scene();c.sidelines();assert.equal(c.cheerMesh.count,120);
 c.Q.name='high';c.G.mode='td';c.sidelines();assert.equal(c.cheerMesh.count,240);
 assert.ok(c.cheerMesh.instanceMatrix.array.every(Number.isFinite));c.G.htShow=1;c.sidelines();assert.equal(c.cheerMesh.visible,false);
});
test('team rails reuse the mesh and release old textures',()=>{
 const c=scene();c.paintRail(c.G.t[0],0);let r=c.rails[0],disposed=false;
 r.material.map.addEventListener('dispose',()=>disposed=true);c.paintRail(c.G.t[1],0);
 assert.equal(r,c.rails[0]);assert.ok(disposed);
});
test('helmet, glove and fabric zones use embedded rig weights',()=>{
 const c={THREE};vm.runInNewContext(section('function kitZones','/* jersey numbers:'),c);
 const raw=Buffer.from(html.match(/window.FNL_PLAYER="([^"]+)"/)[1],'base64');
 const len=raw.readUInt32LE(12),model=JSON.parse(raw.subarray(20,20+len));
 const geometry=new THREE.BufferGeometry();
 for(const [id,n] of [['JOINTS_0','skinIndex'],['WEIGHTS_0','skinWeight']]){
  const a=model.accessors[model.meshes[0].primitives[0].attributes[id]],v=model.bufferViews[a.bufferView];
  const Type={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
  const data=new Type(raw.buffer,raw.byteOffset+28+len+(v.byteOffset||0),v.byteLength/Type.BYTES_PER_ELEMENT);
  const buffer=new THREE.InterleavedBuffer(data,v.byteStride/Type.BYTES_PER_ELEMENT);
  geometry.setAttribute(n,new THREE.InterleavedBufferAttribute(buffer,4,(a.byteOffset||0)/Type.BYTES_PER_ELEMENT,!!a.normalized));
 }
 c.kitZones({geometry,skeleton:{bones:model.skins[0].joints.map(i=>model.nodes[i])}});
 const z=geometry.attributes.kitZone.array;
 for(let k=0;k<3;k++)assert.ok(z.some((v,i)=>i%3===k&&v>.9));
 assert.ok(z.every(v=>v>=0&&v<1.01));
 const mat=c.mkRealMat(new THREE.MeshStandardMaterial()),shader={...THREE.ShaderLib.standard,uniforms:{}};
 mat.onBeforeCompile(shader);assert.match(shader.vertexShader,/vKit=kitZone/);assert.match(shader.fragmentShader,/roughnessFactor=mix/);assert.match(shader.fragmentShader,/vec2 knit/);
});
test('no ghost catch, duplicate pass, or second ball after spike',()=>{
 const c={m:{ball:{}},G:{},p:{catchT:.3},P:{ball:true}};
 const draw=()=>vm.runInNewContext(section('m.ball.visible=!(G.mode','m.crown.visible=!!p.legend'),c);
 draw();assert.equal(c.m.ball.visible,false);c.G.carrier=c.p;draw();assert.equal(c.m.ball.visible,true);
 c.G.flight={};c.p.thr=.4;draw();assert.equal(c.m.ball.visible,false);
 c.G.mode='td';c.G.flight=null;c.G.spike={};draw();assert.equal(c.m.ball.visible,false);
});
test('contact shadows track grounded toes and clear raised feet',()=>{
 const c={THREE,sc:new THREE.Scene(),shadowGeo:new THREE.CircleGeometry(),shadowMat:new THREE.MeshBasicMaterial(),clamp:(v,l,h)=>Math.max(l,Math.min(h,v))};
 vm.runInNewContext(section('var feet=new THREE.InstancedMesh','var numC='),c);
 c.feet.count=0;
 const bone={b:new THREE.Group()};
 bone.b.position.set(2,.15,3);bone.b.updateMatrixWorld();c.contact({h:.5},bone);
 bone.b.position.y=1;bone.b.updateMatrixWorld();c.contact({},bone);
 assert.equal(c.feet.count,1);assert.equal(c.feet.instanceMatrix.array[12],2);assert.equal(c.feet.instanceMatrix.array[14],3);
});
test('replay camera tracks both sidelines without crossing the wall',()=>{
 const c={G:{mode:'replay',rp:{n:61,t:0},carrier:{x:0,y:17}},FDT:.016,TB:{},viewDir:()=>1,cam3:new THREE.PerspectiveCamera(50,1.78,.5,400),lgPivot:new THREE.Group(),X3:x=>x,Z3:z=>z,cx:0,cy:0,fov:50,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))};
 vm.runInNewContext(section('function updateCamera(te)','document.addEventListener'),c);
 for(let i=0;i<=60;i++){
  c.G.rp.t=i;c.G.carrier.y=17-34*i/60;c.updateCamera(0);
  const p=c.cam3.position;assert.ok(Math.abs(p.z)<=18&&p.y>6&&p.x<0);
  assert.ok(Math.abs(c.cam3.quaternion.length()-1)<1e-6);
 }
});
