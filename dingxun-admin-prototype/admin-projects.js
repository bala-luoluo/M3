/* Local prototype only: this module never downloads APKs or calls hardening services. */
window.createAdminProjectManager = function(api, options = {}) {
  const {getData, save, esc, merchantOptions, mcell, detailMerchant, close, time} = api;
  const ios = options.platform === 'ios';
  const collection = options.collection || (ios ? 'iosApps' : 'apps');
  const listTitle = options.title || (ios ? 'TF' : 'APK 加固项目');
  const text = value => ios ? String(value).replaceAll('APK 加固项目',listTitle).replaceAll('加固','签名').replaceAll('APK','IPA').replaceAll('.apk','.ipa').replaceAll('application/vnd.android.package-archive','application/octet-stream') : String(value);
  // Translate template literals only, preserving user names, URLs and other inserted values.
  const ui = (parts, ...values) => parts.reduce((html, part, i) => html + text(part) + (i < values.length ? values[i] : ''), '');
  const toast = message => api.toast(text(message));
  const modal = (title, body) => api.modal(text(title), body);
  const projects = () => getData()[collection] || (getData()[collection] = []);
  const $ = id => document.getElementById(id);
  let filters = {}, mode = '', target = null, sourceMode = 'url', pickedFile = null;
  const installNames = {public:'公开',slider:'滑块验证',code:'下载码'};
  let draft = {}, sourceDraft = {url:'', file:null};
  const data = () => getData();
  // Merchant services are application-scoped; never infer a purchase from balance or plan catalog.
  function syncUploads() {
    if(ios)return;
    let uploads;try{uploads=JSON.parse(localStorage.getItem('apksafe-apps-v1')??localStorage.getItem('dingxun-apps-v1'))}catch{return}
    if(!Array.isArray(uploads))return;
    for(const u of uploads){
      let a=projects().find(a=>a.merchantAppId===u.id||a.id===u.id);
      if(!a){a={id:u.id,merchantAppId:u.id,name:u.name,merchant:u.merchant||'',source:u.fileName||'',sourceMode:'file',enabled:false,task:'未加固',created:u.created};projects().push(a)}
      if(PackageCategory.valid(u.packageCategory))a.packageCategory=u.packageCategory;a.merchantAppId=u.id;a.service=u.service||null;a.servicePaused=!!u.paused||u.status==='暂停';
    }
  }
  function entitlement(a) {
    const s=a?.service;
    if(!s)return {allowed:false,status:'未开通',reason:'商户尚未购买该应用的套餐服务',service:null};
    const expiry=s.expires?new Date(s.expires.replace(' ','T')).getTime():Infinity;
    const status=!Number.isFinite(expiry)&&s.expires?'状态待核验':expiry<=Date.now()?'已过期':a.servicePaused?'已暂停':'服务中';
    return {allowed:status==='服务中',status,reason:status==='服务中'?'':'套餐服务'+status+'，无法操作',service:s};
  }
  function serviceCells(a){const e=entitlement(a),s=e.service;return ui`<td class="pm-plan">${s?`<b>${esc(s.name)}</b><div class="pm-hint">${esc(s.features||'套餐权益未记录')}</div><div class="pm-hint">有效期至：${esc(s.expires||'永久')}</div>`:'未购买套餐'}</td><td><span class="pm-badge ${e.allowed?'green':'gray'}">${e.status}</span>${!e.allowed?`<div class="pm-hint">${esc(text(e.reason))}</div>`:''}</td>`}
  function normalize(a) {
    a.project = a.project || 'legacy_' + a.id.toLowerCase();
    a.source = a.source ?? a.url ?? '';
    a.sourceMode = a.sourceMode || (/^https?:\/\//i.test(a.source) ? 'url' : 'file');
    a.enabled = a.enabled ?? (ios?!['停止','停用','已停止','已停用'].includes(a.packageStatus||a.status):a.status !== '已停止');
    a.task = a.task || (ios?'未签名':a.status||'未加固');
    a.updated = a.updated || a.last || a.created || '—';
    a.downloadUrl = a.downloadUrl || null;
    a.versions = a.versions || [];
    if(ios){a.installMethod=['public','slider','code'].includes(a.installMethod)?a.installMethod:'public';}
    return a;
  }
  function taskState(a){
    const raw=a.task||(ios?'未签名':a.status||'未加固');
    return ios?({'未加固':'未签名','待加固':'待签名','加固中':'签名中','加固成功':'签名成功','加固失败':'签名失败'}[raw]||raw):raw;
  }
  function taskBadge(a) {
    const status=taskState(a);
    const tone=['加固中','签名中','处理中'].includes(status)?'blue':['加固成功','签名成功','上传完成','处理成功','成功'].includes(status)?'green':['加固失败','签名失败','处理失败','失败'].includes(status)?'red':['待加固','待签名','待处理'].includes(status)?'amber':'gray';
    return `<span class="pm-badge ${tone}">${esc(status)}</span>`;
  }
  function render(initial = {}) {
    filters = {packageCategory:'',keyword:'', enabled:'all', merchant:'', serviceStatus:'', ...initial};
    syncUploads();projects().forEach(normalize);
    $('content').innerHTML = ui`<div class="project-manager">
      <div class="pm-pagehead"><div><div class="pm-eyebrow">PROJECT OPERATIONS</div><h1>APK 加固项目</h1><p>管理原包版本与加固任务。创建项目后不会自动开始加固。</p></div><button class="pm-primary pm-big" id="pmCreate">＋　创建项目</button></div>
      <section class="pm-overview"><div class="pm-metric"><span>项目总数</span><strong id="pmTotal"></strong><small>当前管理范围</small></div><div class="pm-metric"><span>已启用项目</span><strong class="pm-accent" id="pmActive"></strong>${ios?'':'<small>加固操作仍需有效套餐</small>'}</div><div class="pm-metric"><span>加固进行中</span><strong id="pmRunning"></strong><small>本次任务继续执行</small></div><div class="pm-metric"><span>待处理异常</span><strong id="pmIssues"></strong><small>查看任务结果和原因</small></div></section>
      <section class="pm-panel"><div class="pm-panelhead"><div><strong>项目列表</strong><p>管理加固操作，查看最近一次成功产物的下载链接</p></div><div class="pm-toolbar"><input id="pmSearch" class="pm-search" placeholder="搜索项目名或英文 type" aria-label="搜索项目">${ios?'':`<select id="pmCategoryFilter" aria-label="筛选应用类型"><option value="">全部应用类型</option><option value="chess">棋牌包</option><option value="live">直播包</option><option value="pending">待分类</option></select>`}<select id="pmMerchantFilter" aria-label="筛选所属商户">${merchantOptions()}</select><select id="pmStatusFilter" aria-label="筛选项目状态"><option value="all">全部状态</option><option value="active">已启用</option><option value="paused">${ios?'停止':'已停止'}</option></select>${ios?'':`<select id="pmServiceFilter" aria-label="筛选服务状态"><option value="">全部服务状态</option>${['未开通','服务中','已过期','已暂停','状态待核验'].map(status=>`<option value="${status}">${status}</option>`).join('')}</select>`}<button class="pm-quiet" id="pmReset">重置</button></div></div>
      <div class="pm-table-wrap"><table class="pm-table ${ios?'tf-table':''}">${ios?'<colgroup><col style="width:220px"><col style="width:180px"><col style="width:110px"><col style="width:130px"><col style="width:300px"><col style="width:100px"><col style="width:120px"><col style="width:110px"><col style="width:220px"><col style="width:190px"><col style="width:210px"></colgroup>':''}<thead><tr>${ios?'<th>应用名称</th><th>版本</th><th>iOS消耗量</th><th>Android下载量</th><th>下载地址</th><th>应用状态</th><th>任务状态</th><th>安装方式</th><th>备注</th><th>更新时间</th><th class="pm-sticky">操作</th>':'<th>项目</th><th>应用类型</th><th>所属商户</th><th>套餐内容</th><th>服务状态</th><th>原包 A</th><th>项目状态</th><th>最近任务</th><th>最近操作</th><th class="pm-sticky">操作</th>'}</tr></thead><tbody id="pmRows"></tbody></table></div><div class="pm-footer"><span id="pmCount"></span><span>本地交互演示，未接入加固服务</span></div></section>
      <div class="pm-note"><b>操作说明</b>　未开通套餐服务的应用不可开始加固、重新启用或版本升级。开始加固：手动触发项目任务。停止：停用后续及定时任务，正在执行的本次任务继续完成。版本升级：仅更新原包 A，不自动开始加固。下载链接：展示最近一次成功产物的地址和二维码。</div></div>`;
    $('pmSearch').value=filters.keyword;if($('pmCategoryFilter')){$('pmCategoryFilter').value=filters.packageCategory;$('pmCategoryFilter').onchange=()=>{filters.packageCategory=$('pmCategoryFilter').value;draw()};}
    $('pmMerchantFilter').value=filters.merchant;
    $('pmStatusFilter').value=filters.enabled;
    if($('pmServiceFilter'))$('pmServiceFilter').value=filters.serviceStatus;
    $('pmSearch').oninput=()=>{filters.keyword=$('pmSearch').value;draw()};
    $('pmMerchantFilter').onchange=()=>{filters.merchant=$('pmMerchantFilter').value;draw()};
    $('pmStatusFilter').onchange=()=>{filters.enabled=$('pmStatusFilter').value;draw()};
    if($('pmServiceFilter'))$('pmServiceFilter').onchange=()=>{filters.serviceStatus=$('pmServiceFilter').value;draw()};
    $('pmReset').onclick=()=>render();
    $('pmCreate').onclick=()=>open('create');
    $('pmRows').onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.detail){detailMerchant(b.dataset.detail);return}
      if(b.dataset.projectAction)open(b.dataset.projectAction,projects().find(a=>a.id===b.dataset.id));
    };
    draw();
  }
  function draw() {
    const all=projects().map(normalize), q=filters.keyword.trim().toLowerCase();
    const scope=all.filter(a=>!filters.merchant||(filters.merchant==='unassigned'?!a.merchant:a.merchant===filters.merchant));
    const shown=scope.filter(a=>(!q||(a.name+' '+a.project).toLowerCase().includes(q))&&(filters.enabled==='all'||(filters.enabled==='active')===a.enabled)&&(ios||!filters.packageCategory||(filters.packageCategory==='pending'?!PackageCategory.valid(a.packageCategory):a.packageCategory===filters.packageCategory))&&(ios||!filters.serviceStatus||entitlement(a).status===filters.serviceStatus));
    $('pmTotal').textContent=String(scope.length).padStart(2,'0');
    $('pmActive').textContent=String(scope.filter(a=>a.enabled).length).padStart(2,'0');
    $('pmRunning').textContent=String(scope.filter(a=>['加固中','签名中','处理中'].includes(taskState(a))).length).padStart(2,'0');
    $('pmIssues').textContent=String(scope.filter(a=>['加固失败','签名失败','处理失败','失败'].includes(taskState(a))).length).padStart(2,'0');
    $('pmRows').innerHTML=shown.map(a=>ios?iosRow(a):ui`<tr><td><div class="pm-project">${esc(a.name)}</div><div class="pm-type">${esc(a.project)}</div></td><td><span class="pm-badge">${esc(PackageCategory.label(a.packageCategory))}</span>${!PackageCategory.valid(a.packageCategory)?`<button class="pm-quiet" data-project-action="category" data-id="${esc(a.id)}">设置类型</button>`:''}</td><td>${mcell(a.merchant)}</td>${serviceCells(a)}<td><div class="pm-source" title="${esc(a.source)}">${esc(a.source||'未设置')}</div></td><td><span class="pm-badge ${a.enabled?'green':'gray'}">${a.enabled?'已启用':'已停止'}</span></td><td>${taskBadge(a)}</td><td>${esc(a.updated)}</td><td class="pm-sticky"><div class="pm-row-actions"><button class="pm-secondary" data-project-action="start" data-id="${esc(a.id)}" ${a.task==='加固中'||!entitlement(a).allowed?'disabled':''} title="${esc(text(entitlement(a).reason))}">${a.enabled?text('开始加固'):'重新启用'}</button><button class="pm-quiet" data-project-action="upgrade" data-id="${esc(a.id)}" ${!entitlement(a).allowed?'disabled':''} title="${esc(text(entitlement(a).reason))}">版本升级</button><button class="pm-danger" data-project-action="stop" data-id="${esc(a.id)}" ${!a.enabled?'disabled':''}>停止</button><button class="pm-download" data-project-action="download" data-id="${esc(a.id)}" ${!a.downloadUrl?'disabled':''}>下载链接</button><button class="pm-associate" data-project-action="merchant" data-id="${esc(a.id)}">关联商户</button></div></td></tr>`).join('')||`<tr><td colspan="${ios?11:10}" class="pm-empty">没有找到符合条件的项目</td></tr>`;
    $('pmCount').textContent=`共 ${shown.length} 个项目`;
  }
  function iosRow(a){
    const count=v=>Number.isFinite(v)&&v>=0?esc(v.toLocaleString('en-US')):'—';
    const address=(label,url)=>`<div class="tf-address"><span>${label}：</span>${url?`<span class="tf-url" title="${esc(url)}">${esc(url)}</span>`:'<span>—</span>'}</div>`;
    const icon=typeof a.icon==='string'&&(/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(a.icon))?`<img src="${esc(a.icon)}" alt="" class="tf-icon">`:'<span class="tf-icon tf-icon-placeholder" aria-hidden="true">APP</span>';
    return `<tr><td><div class="tf-app">${icon}<div><div class="pm-project">${esc(a.name)}</div><div class="pm-hint">${esc(a.size||'—')}${a.size?' MB':''}</div></div></div></td><td><div>${esc(a.version||'—')}</div><div class="pm-hint tf-bundle">${esc(a.bundleId||'—')}</div></td><td>${count(a.iosUsage)}</td><td>${count(a.androidDownloads)}</td><td>${address('主用',a.downloadUrl)}${address('备用',a.backupDownloadUrl)}</td><td><span class="pm-badge ${a.enabled?'green':'gray'}">${a.enabled?'已启用':a.packageStatus==='停用'||a.status==='停用'?'停用':'停止'}</span></td><td class="tf-task-state">${taskBadge(a)}</td><td>${installNames[a.installMethod]}</td><td class="tf-remark" title="${esc(a.note||'')}">${esc(a.note||'—')}</td><td class="tf-updated">${esc(a.updated)}</td><td class="pm-sticky"><div class="pm-row-actions"><button class="pm-secondary" data-project-action="settings" data-id="${esc(a.id)}">设置</button><button class="${a.enabled?'pm-danger':'pm-secondary'}" data-project-action="toggle" data-id="${esc(a.id)}">${a.enabled?'停用':'启用'}</button><button class="pm-danger" data-project-action="delete" data-id="${esc(a.id)}">删除</button></div></td></tr>`;
  }
  function sourceFields() {
    return ui`<div class="pm-field"><label>原包 A <em>*</em></label><div class="pm-source-tabs"><button type="button" data-pm-source="url" class="${sourceMode==='url'?'active':''}">下载链接</button><button type="button" data-pm-source="file" class="${sourceMode==='file'?'active':''}">上传 APK</button></div>${sourceMode==='url'?ui`<input id="pmSourceUrl" type="url" value="${esc(sourceDraft.url)}" placeholder="https://example.com/app-release.apk"><div class="pm-hint">填写可访问的 APK 下载地址</div>` : ui`<label class="pm-upload" for="pmSourceFile">点击选择 APK 文件<br><small>仅支持 .apk 文件</small></label><input id="pmSourceFile" type="file" accept=".apk,application/vnd.android.package-archive" hidden><div class="pm-hint" id="pmFileHint">${esc(sourceDraft.file?.name||'尚未选择文件')}</div>`}</div>`;
  }
  function confirmOffline(a){
    modal('提示','<div class="sign-offline-message"><span aria-hidden="true">ⓘ</span><p>确定下架吗?</p></div><div id="offlineError" class="pm-error" role="alert"></div><div class="pm-dialog-actions"><button type="button" class="pm-quiet" id="offlineCancel">取消</button><button type="button" class="pm-primary" id="offlineConfirm">确定</button></div>');
    $('modal').classList.add('sign-offline-dialog');
    const dismiss=()=>{$('modal').classList.remove('sign-offline-dialog');close()};
    $('offlineCancel').onclick=dismiss;
    $('offlineConfirm').onclick=()=>{const previous={...a};a.enabled=false;a.packageStatus='停止';a.status='停止';a.updated=time();try{save()}catch{Object.keys(a).forEach(key=>delete a[key]);Object.assign(a,previous);$('offlineError').textContent='下架保存失败，请重试';return}dismiss();if($('tfToggle'))$('tfToggle').textContent='上架';toast('应用已下架，包状态为停止（本地）')};
  }
  function confirmAvailability(a,fromSettings=false){
    const enabled=!!a.enabled,label=enabled?'停用':'启用';
    modal(label+'应用',`<p class="pm-dialog-sub">${esc(a.name)}</p><p>确认${label}此应用吗？</p><div class="pm-error" id="availabilityError" role="alert"></div><div class="pm-dialog-actions"><button class="pm-quiet" id="availabilityCancel" type="button">取消</button><button class="${enabled?'pm-danger':'pm-primary'}" id="availabilityConfirm" type="button">确认${label}</button></div>`);
    $('availabilityCancel').onclick=close;
    $('availabilityConfirm').onclick=()=>{
      if(!!a.enabled!==enabled){$('availabilityError').textContent='应用状态已变化，请关闭后重试';return}
      const previous={...a};a.enabled=!enabled;a.packageStatus=a.enabled?'已启用':'停用';a.status=a.packageStatus;a.updated=time();
      try{save()}catch{Object.keys(a).forEach(key=>delete a[key]);Object.assign(a,previous);$('availabilityError').textContent='保存失败，请重试';return}
      close();if(fromSettings){if($('tfToggle'))$('tfToggle').textContent=a.enabled?'下架':'上架'}else draw();toast('应用已'+label+'（本地）');
    };
  }
  function open(action,a=null) {
    if(ios&&action==='toggle'){confirmAvailability(a);return}
    if(ios&&action==='create'){window.openSignPublish({getData,collection,listTitle,save,esc,modal,close,toast,time,onCreated:()=>draw()});return}
    if(ios&&action==='settings'){window.renderTFSettings({app:normalize(a),save,esc,toast,listTitle,onBack:()=>render(filters),onUpgrade:()=>window.openSignPublish({getData,collection,listTitle,save,esc,modal,close,toast,time,existingApp:a,onCreated:()=>open('settings',a)}),onToggle:()=>{if(a.enabled)confirmOffline(a);else confirmAvailability(a,true)}});return}
    syncUploads();if(['start','upgrade'].includes(action)&&!entitlement(a).allowed){toast(entitlement(a).reason);return}
    mode=action;target=a;sourceMode='url';pickedFile=null;draft={name:'',type:'',packageCategory:'',merchant:filters.merchant==='unassigned'?'':filters.merchant};sourceDraft={url:'',file:null};
    const titles={category:'设置应用类型',delete:'删除应用',settings:'应用设置',create:'创建项目',upgrade:'包版本升级',stop:'停止加固',start:a&&!a.enabled?'重新启用项目':'开始加固',download:'加固包下载链接',merchant:'关联所属商户'};
    if(a)normalize(a);
    modal(titles[action],'<div id="pmDialog"></div>');
    $('modal').classList.add('project-dialog');
    renderDialog();
  }
  function renderDialog() {
    const summary=target?`<p class="pm-dialog-sub">${esc(target.name)} / ${esc(target.project)}</p>`:'';
    let body='';
    if(mode==='delete')body=`${summary}<p class="pm-explanation warning">确认从当前签名列表删除此应用？删除后该应用的本地配置与下载码将一并移除，请确认已保留所需信息。</p>`;
    if(mode==='category')body=`${summary}<div class="pm-field"><label for="pmPackageCategory">应用类型 <em>*</em></label><select id="pmPackageCategory"><option value="">请选择应用类型</option><option value="chess">棋牌包</option><option value="live">直播包</option></select></div><p class="pm-hint">补充后购买仅可使用同类型套餐，不改变已有权益。</p>`;
    if(mode==='create')body=ui`<p class="pm-dialog-sub">填写项目信息并保存。创建后不会自动加固。</p><div class="pm-field"><label for="pmProjectMerchant">所属商户 <em>*</em></label><select id="pmProjectMerchant">${merchantOptions(draft.merchant,false,true)}</select></div><div class="pm-field"><label for="pmProjectName">项目中文名 <em>*</em></label><input id="pmProjectName" maxlength="120" value="${esc(draft.name)}" placeholder="例如：王妃直播"></div><div class="pm-field"><label for="pmProjectType">英文 type <em>*</em></label><input id="pmProjectType" maxlength="64" value="${esc(draft.type)}" placeholder="例如：wangfei"><div class="pm-hint">唯一标识，只能使用小写字母、数字和下划线，且以字母开头</div></div>${ios?'':`<div class="pm-field"><label for="pmPackageCategory">应用类型 <em>*</em></label><select id="pmPackageCategory"><option value="">请选择应用类型</option><option value="chess" ${draft.packageCategory==='chess'?'selected':''}>棋牌包</option><option value="live" ${draft.packageCategory==='live'?'selected':''}>直播包</option></select></div>`}${sourceFields()}<p class="pm-explanation">保存后项目为“已停止”；商户为该应用开通套餐服务后，才可启用并开始加固。</p>`;
    if(mode==='upgrade')body=ui`${summary}<div class="pm-field"><label>当前原包</label><div class="pm-current-source">${esc(target.source||'未设置')}</div></div>${sourceFields()}<p class="pm-explanation">只替换原包 A，不触发加固；保留历史版本及最近一次成功产物。</p>`;
    if(mode==='start')body=ui`${summary}<p class="pm-explanation">${target.enabled?'确认使用当前原包开始加固？实际执行与上传待接口接入。':'此操作仅重新启用项目，之后可单独点击“开始加固”。'}</p>`;
    if(mode==='stop')body=ui`${summary}<p class="pm-explanation warning">停止后不再触发新的加固，并关闭项目定时任务。若已有任务正在执行，本次任务继续完成。</p>`;
    if(mode==='merchant')body=ui`${summary}<div class="pm-field"><label for="pmProjectMerchant">所属商户 <em>*</em></label><select id="pmProjectMerchant">${merchantOptions(target.merchant,false,true)}</select></div><p class="pm-hint">变更归属需再次确认，历史充值订单不随应用变更。</p>`;
    if(mode==='download')body=ui`${summary}<div class="pm-download-panel"><div><div class="pm-field"><label>下载链接</label><div class="pm-url" id="pmDownloadUrl">${esc(target.downloadUrl)}</div></div><button class="pm-secondary" id="pmCopyUrl" type="button">复制链接</button><p class="pm-hint">最近一次成功加固产物。复制全部包含项目、下载链接及可用的二维码。</p></div>${target.downloadQr?`<div class="pm-qr"><img id="pmDownloadQr" src="${esc(target.downloadQr)}" alt="该下载链接的二维码"></div>`:'<p class="pm-hint">该产物二维码待服务接入后生成。</p>'}</div>`;
    const labels={category:'保存类型',delete:'确认删除',settings:'保存设置',create:'创建项目',upgrade:'确认替换',stop:'确认停止',start:target&&!target.enabled?'确认启用':'确认开始',download:'复制全部',merchant:'保存关联'};
    $('pmDialog').innerHTML=ui`${body}<div id="pmError" class="pm-error" role="alert"></div><div class="pm-dialog-actions"><button class="pm-quiet" id="pmCancel" type="button">${mode==='download'?'关闭':'取消'}</button><button class="${['stop','delete'].includes(mode)?'pm-danger':'pm-primary'}" id="pmSubmit" type="button">${text(labels[mode])}</button></div>`;
    $('pmCancel').onclick=close;
    $('pmSubmit').onclick=submit;
    $('pmDialog').querySelectorAll('[data-pm-source]').forEach(b=>b.onclick=()=>{
      if(mode==='create')draft={packageCategory:$('pmPackageCategory')?.value||'',name:$('pmProjectName').value,type:$('pmProjectType').value,merchant:$('pmProjectMerchant').value};
      if($('pmSourceUrl'))sourceDraft.url=$('pmSourceUrl').value;
      sourceMode=b.dataset.pmSource;renderDialog();
    });
    if($('pmSourceFile'))$('pmSourceFile').onchange=e=>{pickedFile=e.target.files?.[0]||null;sourceDraft.file=pickedFile;$('pmFileHint').textContent=pickedFile?.name||'尚未选择文件'};
    if($('pmCopyUrl'))$('pmCopyUrl').onclick=async()=>{try{await navigator.clipboard.writeText(target.downloadUrl);toast('下载链接已复制')}catch{error('复制失败，请手动选择下载链接复制')}};
  }
  function error(message){$('pmError').textContent=text(message)}
  function allowedMerchant(id,existing='') {
    const m=data().merchants.find(m=>m.id===id);
    return m&&(m.status==='正常'||m.id===existing);
  }
  async function submit() {
    syncUploads();if(['start','upgrade'].includes(mode)&&!entitlement(target).allowed){error(entitlement(target).reason);return}
    let message='';const beforeProjects=structuredClone(projects());
    if(mode==='category'){
      if(PackageCategory.valid(target.packageCategory)){error('应用类型已设置，请关闭后刷新');return}
      const category=$('pmPackageCategory').value;if(!PackageCategory.valid(category)){error('请选择应用类型');return}
      try{
        const sourceKey=localStorage.getItem('apksafe-apps-v1')!==null?'apksafe-apps-v1':'dingxun-apps-v1';
        const uploads=JSON.parse(localStorage.getItem(sourceKey)||'[]'),source=Array.isArray(uploads)?uploads.find(u=>u.id===(target.merchantAppId||target.id)):null;
        if(source){if(PackageCategory.valid(source.packageCategory)){error('应用类型已由商户设置，请刷新列表');return}source.packageCategory=category;localStorage.setItem(sourceKey,JSON.stringify(uploads));target.packageCategory=category;}
        else{target.packageCategory=category;target.updated=time();save();}
      }catch{getData()[collection]=beforeProjects;target=projects().find(a=>a.id===target.id);error('保存失败，请重试');return}
      close();draw();toast('应用类型已保存');return;
    }
    if(ios&&mode==='delete'){
      const index=projects().findIndex(a=>a.id===target.id);
      if(index<0){error('应用不存在，请刷新列表');return}
      const removed=projects().splice(index,1)[0];
      try{save()}catch{projects().splice(index,0,removed);error('删除保存失败，请重试');return}
      close();draw();toast('应用已删除（本地）');return;
    }

    if(mode==='download'){
      try{
        const plain=`项目：${target.name}\n下载链接：${target.downloadUrl}`;
        let qr='';const img=$('pmDownloadQr');
        if(img){if(!img.complete||!img.naturalWidth)throw new Error('二维码尚未加载');const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0);qr=`<p><img src="${canvas.toDataURL('image/png')}" alt="下载二维码" width="170" height="170"></p>`}
        await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([plain],{type:'text/plain'}),'text/html':new Blob([`<p>项目：${esc(target.name)}</p><p>下载链接：${esc(target.downloadUrl)}</p>${qr}`],{type:'text/html'})})]);
        toast('项目、下载链接和可用二维码已复制');
      }catch{error('复制全部失败，请单独复制链接或手动复制')}
      return;
    }
    if(mode==='create'||mode==='upgrade'){
      const source=sourceMode==='url'?$('pmSourceUrl').value.trim():sourceDraft.file?.name;
      if(!source){error('请填写下载链接或选择 APK 文件');return}
      if(sourceMode==='url'){try{const url=new URL(source);if(!['http:','https:'].includes(url.protocol)||!url.hostname)throw Error()}catch{error('请填写有效的 http 或 https 下载链接');return}}
      if(sourceMode==='file'&&!(ios?/\.ipa$/i:/\.apk$/i).test(source)){error('请选择 APK 文件');return}
      if(mode==='create'){
        const name=$('pmProjectName').value.trim(),project=$('pmProjectType').value.trim(),merchant=$('pmProjectMerchant').value;
        const packageCategory=ios?undefined:$('pmPackageCategory').value;if(!ios&&!PackageCategory.valid(packageCategory)){error('请选择应用类型');return}
        if(!name||!project){error('请填写项目中文名和英文 type');return}
        if(!/^[a-z][a-z0-9_]{0,63}$/.test(project)){error('英文 type 格式不正确');return}
        if(projects().some(a=>a.project===project)){error('英文 type 已存在');return}
        if(!allowedMerchant(merchant)){error('请选择正常状态的所属商户');return}
        projects().unshift({id:(ios?collection+'_':'A')+Date.now(),platform:ios?'ios':'android',...(!ios?{packageCategory}:{}),...(ios?{installMethod:'public',iosUsage:0,androidDownloads:0}:{}),name,project,merchant,source,sourceMode,url:sourceMode==='url'?source:'',enabled:false,task:'未加固',status:'未加固',created:time(),updated:time(),downloadUrl:null,versions:[]});
        message='项目已创建，尚未开始加固';
      }else{
        target.versions.push({source:target.source,sourceMode:target.sourceMode,downloadUrl:target.downloadUrl,changed:time()});
        target.source=source;target.sourceMode=sourceMode;target.url=sourceMode==='url'?source:'';
        // A source upgrade never cancels an already running task.
        if(target.task!=='加固中'){target.task='待加固';target.status=target.task}
        target.updated=time();message='原包 A 已替换，尚未触发新的加固任务';
      }
    }else if(mode==='merchant'){
      const id=$('pmProjectMerchant').value;
      if(!allowedMerchant(id,target.merchant)){error('停用商户不可建立新归属，请选择正常商户');return}
      if(target.merchant&&id!==target.merchant){
        if($('pmSubmit').dataset.confirm!==id){$('pmSubmit').dataset.confirm=id;error('请再次核对所属商户；确认变更后，历史充值订单不会迁移。');$('pmSubmit').textContent='确认变更所属商户';return}
      }
      target.merchant=id;message='所属商户已保存（本地）';
    }else if(mode==='stop'){
      target.enabled=false;if(target.task!=='加固中'){target.task='已停止';target.status=target.task}target.updated=time();message='项目已停止；正在执行的本次任务继续完成';
    }else if(mode==='start'){
      if(target.task==='加固中'){error('已有加固任务正在执行，请等待本次任务完成');return}
      if(!target.source){error('请先通过版本升级设置原包 A');return}
      if(!target.enabled){target.enabled=true;target.task='待加固';message='项目已重新启用，尚未开始加固'}
      else{target.task='加固中';message='已触发开始加固（本地演示）'}
      target.status=target.task;target.updated=time();
    }
    try{save()}catch{getData()[collection]=beforeProjects;if(target)target=projects().find(a=>a.id===target.id);error('本地保存失败，请检查存储空间后重试');return}
    close();draw();toast(message);
  }
  window.addEventListener('storage',e=>{if(!ios&&(!api.isActive||api.isActive())&&['dingxun-apps-v1','apksafe-apps-v1'].includes(e.key)&&$('pmRows')){syncUploads();draw()}});
  window.addEventListener('dingxun-task-updated',()=>{if(ios&&(!api.isActive||api.isActive())&&$('pmRows'))draw()});
  return {render,associate:id=>open('merchant',projects().find(a=>a.id===id))};
};
