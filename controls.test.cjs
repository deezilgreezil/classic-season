const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
test('inline scripts parse',()=>{for(const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);});
function setup(){
 let t=0,seq=0;
 const timers=new Map(),els={};
 const $=id=>els[id]??={style:{},classList:{add(){},remove(){}},addEventListener(k,f){this[k]=f}};
 const noop=()=>{};
 const c={$,sid:5,IN:{keys:{a:true},mx:1,my:1,pr:[]},TB:{on:true},sbase:$('base'),ac:noop,RC:[],paused:false,
 G:{mode:'drop',playO:{type:'pass'},off:0,carrier:{team:0,role:'QB'},pops:[]},inW:()=>[1,0],
 setTimeout(fn,ms){timers.set(++seq,{fn,at:t+ms});return seq},clearTimeout(id){timers.delete(id)}};
 vm.runInNewContext(html.slice(html.indexOf('var receiverResets='),html.indexOf("bindBtn('bj'")),c);
 function wait(ms){t+=ms;for(const [id,v] of timers)if(t>=v.at){timers.delete(id);v.fn()}}
 function send(type,id=1){$('b2')['pointer'+type]({pointerId:id,preventDefault:noop,stopPropagation:noop})}
 return {c,wait,send,tap(){send('down');send('up')},q:c.IN.pr};
}
test('one tap, one pass',()=>{const {tap,wait,q}=setup();tap();wait(240);assert.deepEqual(q,['2'])});
test('second press reserves the pass even if release crosses deadline',()=>{const {tap,wait,q,send}=setup();tap();wait(200);send('down');wait(90);send('up');wait(500);assert.deepEqual(q,['Q2'])});
test('aim ignores another finger releasing',()=>{const {send,q,wait}=setup();send('down');wait(220);send('up',4);assert.equal(q.length,0);send('up');assert.deepEqual(q,['B2:1.00:0.00'])});
test('cancellation clears hold',()=>{const {send,c,q,wait}=setup();send('down');wait(220);send('cancel');assert.equal(c.G.hold,null);send('up');assert.equal(q.length,0)});
test('reset clears queued pass, keyboard and turbo',()=>{const {tap,c,q,wait}=setup();tap();c.resetFieldInputs();wait(400);assert.equal(q.length,0);assert.equal(c.TB.on,false);assert.equal(c.IN.mx,0);assert.equal(c.IN.keys.a,undefined)});
test('late pass cannot enter a different play',()=>{const {tap,c,q,wait}=setup();tap();c.G.playO={type:'pass'};wait(400);assert.equal(q.length,0)});
