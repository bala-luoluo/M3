window.DownloadModel={
 categories:{tf:'iosApps',super:'iosSuperApps',enterprise:'iosEnterpriseApps'},
 resolve(data,category,id){const collection=this.categories[category]||'iosApps';if(id)return {collection,app:(data[collection]||[]).find(app=>app.id===id)||null};const app=(data[collection]||[])[0];return {collection,app:app||{id:'DOWNLOAD_PREVIEW',name:'绯色 · 演示',size:'64.86',version:'1.0.0',enabled:true,installMethod:'public',tfSettings:{description:'这是一款应用下载页的交互原型。你可以在后台配置应用名称、图标、简介和页面截图，查看不同安装方式的展示效果。安装按钮提供演示流程，不会在设备上安装应用。'},pageSettings:{reviewTitle:'应用体验预览',reviewContent:'这里展示后台配置的评论内容。当前评分和评论均为界面示例，实际评价数据接入后再按真实结果展示。'}}}},
 supportUrl(app){try{const url=new URL((app?.pageSettings?.support||'').trim());return ['http:','https:'].includes(url.protocol)&&url.hostname?url.href:null}catch{return null}},
 available(app){return !!app&&app.enabled!==false&&!['停用','停止','已停用','已停止'].includes(app.packageStatus||app.status)},
 recordSuccess(data,collection,id,platform){const app=(data[collection]||[]).find(app=>app.id===id);if(!this.available(app))return false;const key=platform==='android'?'androidDownloads':'iosDownloads';app[key]=(Number(app[key])||0)+1;return true;}
};
