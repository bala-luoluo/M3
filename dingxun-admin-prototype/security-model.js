/* Local security-flow DEMO. Not a server-side authentication or IP security boundary. */
(function(){
 const STATE_KEY='dingxun-admin-security-v1',SESSION_KEY='dingxun-admin-security-session-v1';
 function normalizeIP(value){
  if(typeof value!=='string')return null;const ip=value.trim();
  if(/^\d+\.\d+\.\d+\.\d+$/.test(ip)){const parts=ip.split('.');if(parts.some(p=>p.length>1&&p[0]==='0'||Number(p)>255))return null;return parts.map(Number).join('.')}
  if(!ip.includes(':')||! /^[0-9a-fA-F:.]+$/.test(ip))return null;
  try{const u=new URL('http://['+ip+']/');return u.hostname.replace(/^\[|\]$/g,'').toLowerCase()}catch{return null}
 }
 function create({storage,sessionStorage,now=()=>Date.now(),uuid=()=>crypto.randomUUID()}){
  let pending=null;
  const error=(code)=>{const e=new Error(code);e.code=code;throw e};
  function initial(){return {schema:1,users:[{id:'ADMIN_DEMO',account:'admin',name:'系统管理员（演示）',password:'Admin123!',role:'admin',enabled:true,googleBound:true,googleRevision:0},{id:'OPERATOR_DEMO',account:'operator',name:'运营人员（演示）',password:'Operator123!',role:'operator',enabled:true,googleBound:false,googleRevision:0}],whitelist:[{id:'IP_DEMO',ip:'192.0.2.10',remark:'初始化演示IP，非真实登录来源',created:new Date(now()).toISOString(),createdBy:'演示初始化'}],audit:[]}}
  function read(){let raw;try{raw=storage.getItem(STATE_KEY)}catch{return error('storage-unavailable')}
   if(raw===null){const state=initial();write(state);return state}
   try{const state=JSON.parse(raw);if(state.schema!==1||!Array.isArray(state.users)||!Array.isArray(state.whitelist))throw Error();return state}catch{return error('invalid-state')}
  }
  function write(state){try{storage.setItem(STATE_KEY,JSON.stringify(state))}catch{return error('save-failed')}}
  function userView(user){return {id:user.id,account:user.account,name:user.name,role:user.role,enabled:user.enabled,googleBound:!!user.googleBound,googleRevision:user.googleRevision||0}}
  function allowed(state,ip){return !!ip&&state.whitelist.some(row=>normalizeIP(row.ip)===ip)}
  function audit(state,action,actor,target,ip){state.audit=Array.isArray(state.audit)?state.audit:[];state.audit.unshift({id:uuid(),action,actor,target,ip,at:new Date(now()).toISOString()});state.audit=state.audit.slice(0,100)}
  function removeSession(){try{sessionStorage.removeItem(SESSION_KEY)}catch{}}
  function issue(user,ip){const session={id:uuid(),userId:user.id,googleRevision:user.googleRevision||0,sourceIP:ip,expires:now()+8*60*60*1000};try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(session))}catch{removeSession();return error('session-unavailable')}pending=null;return {stage:'authenticated',user:userView(user)}}
  function session(ipValue){let existing;try{existing=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null')}catch{removeSession();return null}
   if(!existing)return null;try{const state=read(),ip=normalizeIP(ipValue),user=state.users.find(u=>u.id===existing.userId);if(!user||!user.enabled||!user.googleBound||existing.googleRevision!==(user.googleRevision||0)||existing.expires<=now()||existing.sourceIP!==ip||!allowed(state,ip)){removeSession();return null}return {...userView(user),sourceIP:ip}}catch{removeSession();return null}
  }
  function requireUser(ip){const current=session(ip);if(!current)return error('login-required');return current}
  function requireAdmin(ip){const current=requireUser(ip);if(current.role!=='admin')return error('permission-denied');return current}
  function beginLogin({account,password,googleCode,sourceIP}){
   removeSession();pending=null;const state=read(),ip=normalizeIP(sourceIP);
   if(!allowed(state,ip))return error('ip-not-allowed');
   const user=state.users.find(u=>u.account.toLowerCase()===String(account||'').trim().toLowerCase());
   if(!user||!user.enabled||password!==user.password)return error('invalid-credentials');
   if(!user.googleBound)return error('google-not-bound');
   if(!/^\d{6}$/.test(String(googleCode||''))||googleCode!=='123456')return error('invalid-google-code');
   audit(state,'登录成功',user.id,user.id,ip);write(state);return issue(user,ip);
  }
  function bindGoogle({userId,googleCode,revision},sourceIP){
   const actor=requireAdmin(sourceIP),state=read(),target=state.users.find(u=>u.id===userId);
   if(!target)return error('user-not-found');
   if(target.googleBound||(target.googleRevision||0)!==revision)return error('binding-expired');
   if(googleCode!=='123456')return error('invalid-google-code');
   target.googleBound=true;target.googleRevision=(target.googleRevision||0)+1;target.boundAt=new Date(now()).toISOString();
   audit(state,'后台绑定谷歌验证',actor.id,target.id,normalizeIP(sourceIP));write(state);return userView(target);
  }
  function listUsers(ip){const current=requireUser(ip),state=read();return state.users.filter(u=>current.role==='admin'||u.id===current.id).map(userView)}
  function listWhitelist(ip){requireUser(ip);return read().whitelist.map(row=>({...row}))}
  function addWhitelist({ip:input,remark=''},sourceIP){const actor=requireAdmin(sourceIP),state=read(),ip=normalizeIP(input);if(!ip)return error('invalid-ip');if(state.whitelist.some(row=>normalizeIP(row.ip)===ip))return error('duplicate-ip');if(remark.length>200)return error('remark-too-long');const row={id:uuid(),ip,remark:remark.trim(),created:new Date(now()).toISOString(),createdBy:actor.account};state.whitelist.unshift(row);audit(state,'添加登录IP',actor.id,row.id,normalizeIP(sourceIP));write(state);return {...row}}
  function resetGoogle(userId,sourceIP,googleCode){const actor=requireAdmin(sourceIP),state=read(),target=state.users.find(u=>u.id===userId);if(!target)return error('user-not-found');if(!target.googleBound)return error('google-not-bound');if(googleCode!=='123456')return error('invalid-google-code');target.googleBound=false;target.googleRevision=(target.googleRevision||0)+1;delete target.boundAt;audit(state,'重置谷歌验证',actor.id,target.id,normalizeIP(sourceIP));write(state);if(actor.id===target.id){pending=null;removeSession()}return userView(target)}
  function logout(){pending=null;removeSession()}
  return {initialize:()=>{read()},beginLogin,bindGoogle,session,listUsers,listWhitelist,addWhitelist,resetGoogle,logout,hasSession:()=>{try{return !!sessionStorage.getItem(SESSION_KEY)}catch{return false}}};
 }
 window.AdminSecurityModel={create,normalizeIP,STATE_KEY,SESSION_KEY};
})();
