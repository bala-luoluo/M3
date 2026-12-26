const vm=require('vm'),fs=require('fs'),path=require('path'),assert=require('assert');
const c={window:{},URL,crypto:require('crypto').webcrypto};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../security-model.js'),'utf8'),c);const api=c.window.AdminSecurityModel;
const mem=()=>{const m=new Map;return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const store=mem(),a=api.create({storage:store,sessionStorage:mem()}),o=api.create({storage:store,sessionStorage:mem()}),ip='192.0.2.10';a.initialize();let n=0;
function bad(f,code){assert.throws(f,e=>e.code===code);n++}
function login(m,account,password,code='123456',sourceIP=ip){return m.beginLogin({account,password,googleCode:code,sourceIP})}
function bind(code='123456',revision){const u=a.listUsers(ip).find(u=>u.id==='OPERATOR_DEMO');return a.bindGoogle({userId:u.id,revision:revision??u.googleRevision,googleCode:code},ip)}
bad(()=>login(a,'admin','Admin123!','123456','203.0.113.99'),'ip-not-allowed');bad(()=>login(a,'admin','bad'),'invalid-credentials');bad(()=>login(a,'admin','Admin123!',''),'invalid-google-code');login(a,'admin','Admin123!');
bad(()=>login(o,'operator','Operator123!'),'google-not-bound');assert(!o.hasSession());
bad(()=>bind('000000'),'invalid-google-code');assert(!a.listUsers(ip)[1].googleBound);bind();assert(a.session(ip));assert(!o.hasSession());n++;
login(o,'operator','Operator123!');bad(()=>o.resetGoogle('ADMIN_DEMO',ip,'123456'),'permission-denied');bad(()=>o.bindGoogle({userId:'OPERATOR_DEMO',revision:0,googleCode:'123456'},ip),'permission-denied');
for(const code of ['',undefined,'000000']){const before=store.getItem(api.STATE_KEY);bad(()=>a.resetGoogle('OPERATOR_DEMO',ip,code),'invalid-google-code');assert.equal(store.getItem(api.STATE_KEY),before);assert(o.session(ip));}
a.resetGoogle('OPERATOR_DEMO',ip,'123456');assert(!o.session(ip));assert(a.session(ip));bad(()=>login(o,'operator','Operator123!'),'google-not-bound');bad(()=>bind('123456',0),'binding-expired');bind();login(o,'operator','Operator123!');
a.addWhitelist({ip:'2001:0db8::1'},ip);bad(()=>a.addWhitelist({ip:'2001:db8::1'},ip),'duplicate-ip');
for(const x of ['999.1.2.3','01.2.3.4','192.0.2.10/24','*','192.0.2.10:8080'])bad(()=>a.addWhitelist({ip:x},ip),'invalid-ip');
login(o,'operator','Operator123!','123456','2001:db8::1');assert(o.session('2001:db8::1'));assert(!o.session(ip));n++;
a.resetGoogle('OPERATOR_DEMO',ip,'123456');let before=store.getItem(api.STATE_KEY),set=store.setItem;store.setItem=()=>{throw Error('full')};bad(()=>bind(),'save-failed');assert.equal(store.getItem(api.STATE_KEY),before);store.setItem=set;
a.resetGoogle('ADMIN_DEMO',ip,'123456');assert(!a.session(ip));bad(()=>login(a,'admin','Admin123!'),'google-not-bound');
let s=JSON.parse(store.getItem(api.STATE_KEY));s.whitelist=[];store.setItem(api.STATE_KEY,JSON.stringify(s));bad(()=>login(a,'admin','Admin123!'),'ip-not-allowed');store.setItem(api.STATE_KEY,'{broken');bad(()=>login(a,'admin','Admin123!'),'invalid-state');
console.log('PASS: '+n+' checks — management binding, unbound login denied, reset requires target current code, rollback, stale binding, permissions, IP and sessions');
