/* Prototype callback adapter only. Production callback transport/authentication is not connected. */
window.createSigningTaskStatus=function({getData,save,time,onChange}){
 const collections={tf:'iosApps',super:'iosSuperApps',enterprise:'iosEnterpriseApps'};
 function apply(result){
  const collection=collections[result?.category];
  if(!collection||typeof result?.appId!=='string'||typeof result?.taskId!=='string'||typeof result?.status!=='string'||!result.status.trim()||result.status.length>80)return {ok:false,reason:'invalid-result'};
  const app=(getData()[collection]||[]).find(app=>app.id===result.appId);
  if(!app)return {ok:false,reason:'app-not-found'};
  if(!app.taskRequestId||app.taskRequestId!==result.taskId)return {ok:false,reason:'outdated-task'};
  if(result.sequence!==undefined&&(!Number.isSafeInteger(result.sequence)||result.sequence<0))return {ok:false,reason:'invalid-sequence'};
  if(result.sequence!==undefined&&result.sequence<=(app.taskSequence??-1))return {ok:false,reason:'duplicate-or-outdated-result'};
  const previous={...app};app.task=result.status.trim();app.taskUpdated=time();app.updated=app.taskUpdated;
  if(result.sequence!==undefined)app.taskSequence=result.sequence;
  try{save()}catch{Object.keys(app).forEach(key=>delete app[key]);Object.assign(app,previous);return {ok:false,reason:'save-failed'}}
  onChange?.({collection,appId:app.id});return {ok:true};
 }
 return {apply};
};
