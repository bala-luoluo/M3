/* Local configuration prototype; does not perform signing or download verification. */
window.renderTFSettings=function({app,save,onBack,onUpgrade,onToggle,esc,toast,listTitle='TF'}){
 const $=id=>document.getElementById(id),cfg={cnzz:'',description:'',...app.tfSettings};
 let icon=app.icon||'';
 const safeImage=v=>/^https?:\/\//i.test(v)||/^data:image\/(png|jpeg|webp);base64,/i.test(v);
 const image=(v,cls)=>v&&safeImage(v)?`<img class="${cls}" src="${esc(v)}" alt="应用图标">`:`<span class="${cls} tf-icon-placeholder">APP</span>`;
 const row=(label,body,note='')=>`<div class="tfs-row"><div class="tfs-label">${label}</div><div class="tfs-control">${body}${note?`<p class="tfs-warning">${note}</p>`:''}</div></div>`;
 const url=(label,value)=>`<div class="tfs-download"><span>${label}：</span><span class="tfs-link">${esc(value||'—')}</span>${value?`<button type="button" class="link" data-copy="${esc(value)}">复制</button>`:''}</div>`;
 const metrics=[['今日iOS消耗量',app.iosUsageToday],['昨日iOS消耗量',app.iosUsageYesterday],['iOS累计消耗量',app.iosUsage],['今日Android下载量',app.androidDownloadsToday],['昨日Android下载量',app.androidDownloadsYesterday],['Android累计下载量',app.androidDownloads]];
 $('content').innerHTML=`<div class="tfs-page"><button type="button" class="link" id="tfBack">‹ 返回 ${esc(listTitle)} 列表</button><section class="tfs-card"><h2>基本信息</h2><div class="tfs-summary"><div><div id="tfLogoPreview">${image(icon,'tf-icon')}</div><button type="button" class="link" id="tfLogoChange">更换LOGO</button><input id="tfLogoFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></div><div><strong>${esc(app.name)}</strong><span class="tfs-version">${esc((cfg.signMode||'v3').toUpperCase())}</span><p><button type="button" class="link" id="tfRemarkEdit">备注</button></p></div><div><p>大小：${esc(app.size||'—')}${app.size?' MB':''}</p><p>版本：${esc(app.version||'—')}</p></div><div class="tfs-urls"><p>Bundle ID：${esc(app.bundleId||'—')}</p>${url('下载地址',app.downloadUrl)}${url('备用地址',app.backupDownloadUrl)}</div><div class="tfs-top-actions"><button class="tfs-danger" id="tfToggle">${app.enabled?'下架':'上架'}</button><button class="tfs-primary" id="tfUpgrade">更新</button><a class="link" style="display:block;margin-top:10px" href="download.html?category=${{TF:'tf',超级签:'super',企业签:'enterprise'}[listTitle]||'tf'}&app=${encodeURIComponent(app.id)}" target="_blank" rel="noopener">预览下载页</a></div></div><div class="tfs-metrics">${metrics.map(([label,value])=>`<div><span>${label}</span><strong>${Number.isFinite(value)?esc(value.toLocaleString('en-US')):'—'}</strong></div>`).join('')}</div></section><section class="tfs-card"><div class="tfs-tabs" role="tablist" aria-label="TF设置页签">${['基础设置','页面设置','签发记录','数据统计','合并安卓'].map((label,i)=>`<button role="tab" type="button" data-tf-tab="${i}" aria-selected="${i===0}">${label}</button>`).join('')}</div><div id="tfOtherPanel" hidden></div><form id="tfSettingsForm">
 ${row('CNZZ统计',`<input name="cnzz" maxlength="30" value="${esc(cfg.cnzz)}" placeholder="请输入CNZZ站点ID">`)}
 ${row('应用简介',`<textarea name="description" rows="4" maxlength="2000" placeholder="请输入应用简介">${esc(cfg.description)}</textarea>`)}
 ${row('备注',`<textarea id="tfNote" name="note" rows="2" maxlength="200">${esc(app.note||'')}</textarea>`)}
 <div class="tfs-submit"><p id="tfSettingsError" class="pm-error" role="alert"></p><button type="submit" class="tfs-primary">提交</button><span id="tfDirty" aria-live="polite"></span><p class="pm-hint">本地交互原型：安装验证、签名、MDM及统计服务未接入。</p></div></form></section></div>`;
 const form=$('tfSettingsForm'),error=msg=>$('tfSettingsError').textContent=msg;
 const dirty=()=>{$('tfDirty').textContent='有未提交的修改'};
 form.onchange=dirty;form.oninput=dirty;
 $('tfBack').onclick=onBack;$('tfUpgrade').onclick=onUpgrade;$('tfToggle').onclick=onToggle;
 $('tfRemarkEdit').onclick=()=>{$('tfNote').scrollIntoView({block:'center'});$('tfNote').focus()};
 async function readImage(file,onLoad){if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){error('请选择2MB以内的PNG、JPEG或WebP图片');return}try{const result=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});onLoad(result);dirty()}catch{error('图片读取失败，请重试')}}
 $('tfLogoChange').onclick=()=>$('tfLogoFile').click();$('tfLogoFile').onchange=e=>readImage(e.target.files[0],result=>{icon=result;$('tfLogoPreview').innerHTML=image(icon,'tf-icon')});
 document.querySelectorAll('[data-copy]').forEach(button=>button.onclick=async()=>{try{await navigator.clipboard.writeText(button.dataset.copy);toast('下载地址已复制')}catch{toast('复制失败，请手动复制地址')}});
 const extraTabs=window.SignSettingsTabs.mount({app,save,esc,toast,listTitle});
 document.querySelectorAll('[data-tf-tab]').forEach(button=>button.onclick=()=>{const basic=button.dataset.tfTab==='0';document.querySelectorAll('[data-tf-tab]').forEach(b=>b.setAttribute('aria-selected',String(b===button)));form.hidden=!basic;$('tfOtherPanel').hidden=basic;extraTabs.show(button.dataset.tfTab)});

 form.onsubmit=e=>{e.preventDefault();error('');const fields=Object.fromEntries(new FormData(form)),cnzz=(fields.cnzz||'').trim(),description=fields.description||'',note=(fields.note||'').trim();
 if(cnzz&&!/^\d+$/.test(cnzz)){error('CNZZ站点ID仅支持数字');return}
 if(cnzz.length>30||description.length>2000||note.length>200){error('输入内容超过允许长度');return}
 const old={...app};Object.assign(app,{icon,note,updated:new Date().toLocaleString('sv-SE'),tfSettings:{...app.tfSettings,cnzz,description}});
 try{save()}catch{Object.keys(app).forEach(k=>delete app[k]);Object.assign(app,old);error('保存失败，请重试');return}$('tfDirty').textContent='已保存';toast('设置已保存（本地）');
 };
};
