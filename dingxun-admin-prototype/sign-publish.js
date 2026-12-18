/* Local three-step publishing demo: no IPA bytes are uploaded or parsed. */
window.openSignPublish=function({getData,collection,listTitle,save,esc,modal,close,toast,time,onCreated,existingApp=null}){
 const $=id=>document.getElementById(id);let file=null,timer=null,step=1,progress=0,closed=false;
 modal(existingApp?'更新应用':'发布应用','<div id="signPublishBody"></div>');$('modal').classList.add('sign-publish-dialog');
 const stop=()=>{closed=true;if(timer!==null)clearInterval(timer);$('modal').classList.remove('sign-publish-dialog')};$('modal').addEventListener('close',stop,{once:true});
 const steps=()=>`<div class="publish-steps">${[['选择应用','第一步'],[step===2?'上传中':'解析完成（演示）','第二步'],['上传完成','第三步']].map(([label,title],i)=>`<div class="${i+1===step?'current':i+1<step?'done':''}"><span>${i+1<step?'✓':i+1}</span><div>${title}<small>${i===1&&step===1?'上传应用':label}</small></div></div>`).join('')}</div>`;
 function render(){if(closed)return;const body=$('signPublishBody');
  if(step===1){body.innerHTML=steps()+`<div class="publish-notice"><strong>上传ipa提示：</strong><p>ipa包里必须要有embedded.mobileprovision，确保权限完整；</p><p>ipa包里确保info.plist里的bundleId与二进制执行文件中的bundleId一致；</p><p>ipa包最好是没有被其他机构重签过的包，否则可能导致应用闪退；</p><p>ipa包含有第三方服务且服务与bundleId有关联时，请选择证书推送（如第三方登录和地图等）；</p></div><label class="publish-drop" id="publishDrop" tabindex="0">☁<span>点击上传，或将IPA文件拖到此处，应用大小不超过3.5G</span><input id="publishFile" type="file" accept=".ipa,application/octet-stream" hidden></label><p id="publishError" class="pm-error" role="alert"></p><p class="pm-hint">本地演示：仅检查文件名称及大小，不上传或解析IPA。以上包内要求待真实服务校验。</p>`;
   const pick=files=>{if(files.length!==1){$('publishError').textContent='请选择一个IPA文件';return}const selected=files[0];if(!/\.ipa$/i.test(selected.name)){$('publishError').textContent='仅支持IPA文件';return}if(!selected.size||selected.size>3.5*1024**3){$('publishError').textContent='IPA文件不能为空且大小不能超过3.5GB';return}file={name:selected.name,size:selected.size};step=2;progress=0;render();timer=setInterval(()=>{if(closed){clearInterval(timer);return}progress=Math.min(100,progress+8);if(progress===100){clearInterval(timer);timer=null;step=3;render();return}$('publishProgress').value=progress;$('publishPercent').textContent=progress+'%';$('publishBytes').textContent=(file.size*progress/100/1024**2).toFixed(2)+' MB / '+(file.size/1024**2).toFixed(2)+' MB'},180)};
   $('publishFile').onchange=e=>pick(e.target.files);$('publishDrop').ondragover=e=>e.preventDefault();$('publishDrop').ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files)};$('publishDrop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('publishFile').click()}};
  }else if(step===2){body.innerHTML=steps()+`<div class="publish-app"><span class="publish-icon">IPA</span><div>${esc(file.name)}</div></div><div class="publish-progress"><progress id="publishProgress" max="100" value="${progress}"></progress><span id="publishPercent">${progress}%</span></div><p id="publishBytes" class="publish-bytes">0 MB / ${(file.size/1024**2).toFixed(2)} MB</p><p class="pm-hint">模拟上传进度，未发送文件。关闭弹窗将取消发布。</p>`;
  }else{body.innerHTML=steps()+`<div class="publish-app"><span class="publish-icon">IPA</span><div><strong>${esc(file.name.replace(/\.ipa$/i,''))}</strong><p>版本：未解析（演示）</p><p>${(file.size/1024**2).toFixed(2)} MB</p></div></div><form id="publishConfigForm"><p id="publishError" class="pm-error" role="alert"></p><div class="tfs-submit"><button class="tfs-primary" type="submit">提交</button></div><p class="pm-hint">本地演示未解析图标、版本及Bundle ID；确认应用信息后提交；其他配置可在应用基础设置中调整，真实上传、签名与发布服务未接入。</p></form>`;
   const form=$('publishConfigForm');
   form.onsubmit=e=>{e.preventDefault();if(closed)return;
    const data=getData();data[collection]=data[collection]||[];
    if(existingApp){
      const current=data[collection].find(app=>app.id===existingApp.id);
      if(!current){$('publishError').textContent='应用已不存在，请返回列表刷新';return}
      const previous={...current};
      Object.assign(current,{source:file.name,sourceMode:'file',url:'',size:(file.size/1024**2).toFixed(2),version:'',task:'待处理',taskRequestId:crypto.randomUUID(),taskSequence:-1,updated:time(),versions:[...(current.versions||[]),{source:current.source,sourceMode:current.sourceMode,size:current.size,version:current.version,downloadUrl:current.downloadUrl,task:current.task,taskRequestId:current.taskRequestId,changed:time()}]});
      try{save()}catch{Object.keys(current).forEach(key=>delete current[key]);Object.assign(current,previous);$('publishError').textContent='保存失败，原应用未更新，请重试';return}
      stop();close();onCreated();toast(listTitle+'应用已更新（本地演示）');return;
    }
const id=collection+'_'+crypto.randomUUID(),created=time();const app={id,platform:'ios',name:file.name.replace(/\.ipa$/i,''),project:'app_'+id.replace(/[^a-z0-9_]/gi,'_').toLowerCase(),merchant:'',source:file.name,sourceMode:'file',size:(file.size/1024**2).toFixed(2),version:'',bundleId:'',enabled:true,packageStatus:'已启用',task:'待处理',taskRequestId:crypto.randomUUID(),taskSequence:-1,status:'已启用',iosUsage:0,androidDownloads:0,installMethod:'public',versions:[],created,updated:created,tfSettings:{signMode:'v3',crashHelper:'off',helperUrl:'',language:'zh-CN'},note:'本地演示发布，未上传或解析IPA'};
    data[collection].unshift(app);try{save()}catch{data[collection].splice(data[collection].indexOf(app),1);$('publishError').textContent='保存失败，请重试';return}stop();close();onCreated();toast(listTitle+'应用已创建（本地演示）');
   };
  }
 }
 render();
};
