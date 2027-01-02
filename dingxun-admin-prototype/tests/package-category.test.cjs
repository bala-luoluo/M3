const vm=require('vm'),fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),merchant=path.join(root,'../apksafe-prototype');
let checks=0;function ok(value){assert(value);checks++}
function memory(){const data=new Map();return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
const c={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'package-category.js'),'utf8'),c);const C=c.window.PackageCategory;
ok(C.canPurchase({packageCategory:'chess'},{packageCategory:'chess',status:'启用'}));ok(C.canPurchase({packageCategory:'live'},{packageCategory:'live',status:'启用'}));
for(const [a,p,status]of [['chess','live','启用'],['live','chess','启用'],['','chess','启用'],['chess','','启用'],['chess','chess','停用'],['bad','bad','启用']])ok(!C.canPurchase({packageCategory:a},{packageCategory:p,status}));
function fixture(appCategory='chess',planCategory='chess',status='启用'){
 const store=memory(),app={id:'APP',name:'测试',size:'1',packageCategory:appCategory},plan={id:'P',name:'测试套餐',packageCategory:planCategory,status,price:100,days:30,features:''};
 store.setItem('apksafe-apps-v1',JSON.stringify([app]));store.setItem('apksafe-finance-v1',JSON.stringify({balance:1000}));let plans=[plan],dialog;
 class Element{constructor(){this.children={};this.html='';this.classList={toggle(){},remove(){}}}set innerHTML(v){this.html=v;this.children={};for(const [,id]of v.matchAll(/id="([^"]+)"/g))this.children['#'+id]=new Element;for(const key of ['[data-close]','[data-expand]','[data-detail-close]'])this.children[key]=new Element;this.buttons=[...v.matchAll(/data-plan="(\d+)"/g)].map(m=>({dataset:{plan:m[1]},classList:{toggle(){}}}));}get innerHTML(){return this.html}querySelector(s){return this.children[s]||null}querySelectorAll(s){return s==='[data-plan]'?this.buttons:s==='[data-close]'?[this.children[s]]:[]}setAttribute(){}addEventListener(){}showModal(){this.open=true}close(){this.open=false}}
 const ctx={window:{dispatchEvent(){}},document:{createElement(){dialog=new Element;return dialog},body:{append(){}},activeElement:null},localStorage:store,PackageCategory:C,PlanStore:{read:()=>structuredClone(plans)},toast(){},Event:class{},Date};
 vm.runInNewContext(fs.readFileSync(path.join(merchant,'service.js'),'utf8'),ctx);ctx.window.openAppService(app);
 return {store,app,plan,dialog,plans,confirm:()=>dialog.querySelector('#confirmService').onclick(),saved:()=>JSON.parse(store.getItem('apksafe-apps-v1'))[0]};
}
let f=fixture();f.confirm();ok(f.saved().service.packageCategory==='chess');ok(!f.dialog.open);
f=fixture('live','live');f.confirm();ok(f.saved().service.packageCategory==='live');
for(const [a,p]of [['chess','live'],['live','chess'],['','chess'],['chess','']]){f=fixture(a,p);ok(f.dialog.buttons.length===0);f.confirm();ok(!f.saved().service)}
f=fixture();f.plan.status='停用';f.confirm();ok(!f.saved().service);
f=fixture();f.plan.packageCategory='live';f.confirm();ok(!f.saved().service);
f=fixture();f.plan.price=200;f.confirm();ok(!f.saved().service);
f=fixture();f.store.setItem('apksafe-apps-v1',JSON.stringify([{...f.app,packageCategory:'live'}]));f.confirm();ok(!f.saved().service);
f=fixture();f.plans.splice(0);f.confirm();ok(!f.saved().service);
f=fixture();const before=f.store.getItem('apksafe-apps-v1');f.store.setItem=()=>{throw Error('full')};f.confirm();ok(f.store.getItem('apksafe-apps-v1')===before);ok(f.dialog.open);
const store=memory(),catalog={window:{},localStorage:store,structuredClone};store.setItem('dingxun-plans-v1',JSON.stringify([{id:'OLD',name:'历史',features:''}]));vm.runInNewContext(fs.readFileSync(path.join(merchant,'plans-store.js'),'utf8'),catalog);ok(catalog.window.PlanStore.read()[0].packageCategory===undefined);ok(catalog.window.PlanStore.read()[0].id==='OLD');
console.log('PASS: '+checks+' category/purchase checks (matching, stale catalog/app, pending records, storage failure).');
