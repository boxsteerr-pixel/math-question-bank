import {readLearningData} from './db.js';
const retryMessage = '暂时无法完成更新，仍可继续使用当前版本。可以稍后重试。';
const messageTimeout = 5000;

// Show success only when a previous installed shell is actually present.
export async function showUpdateSuccess(){
  try{
    const version=globalThis.MATH_PWA_VERSION?.appVersion,key='grade7-math-update-notice-'+version;
    const controller=navigator.serviceWorker?.controller;
    if(!version||localStorage.getItem(key)||!controller||document.querySelector('#app-update-success'))return;
    const registration=await navigator.serviceWorker.getRegistration();
    if(registration?.active!==controller||globalThis.__releaseGuard?.valid===false)return;
    const cachesPresent=await caches.keys(),current=globalThis.MATH_PWA_VERSION.cacheVersion;
    if(!cachesPresent.includes(current))return;
    const currentCache=await caches.open(current);
    const match=/^grade7-math-(v\d+)$/.exec(current);
    if(!match)return;
    for(const path of ['./index.html',`./releases/${match[1]}/js/app.js`,`./releases/${match[1]}/data/questions.json`])if(!await currentCache.match(new URL(path,location.href).href))return;
    const marker=new URL('./.pwa-update/pending',location.href).href;
    if(!await currentCache.match(marker))return;
    await readLearningData();
    const release=await askWorker(controller,'GET_RELEASE');
    if(release?.appVersion!==version||release?.cacheVersion!==current)return;
    if(navigator.serviceWorker.controller!==controller||registration.active!==controller||globalThis.__releaseGuard?.valid===false)return;
    const section=document.createElement('section');section.id='app-update-success';section.className='update-banner';section.setAttribute('role','status');
    section.innerHTML=`<span>更新成功 · 当前版本 v${version}。学习数据读取正常。新版资源与学习数据已就绪。</span><button type="button">知道了</button>`;
    section.querySelector('button').onclick=()=>{localStorage.setItem(key,'dismissed');section.remove()};document.body.prepend(section);
  }catch(error){console.warn('更新提示暂不可用',error)}
}

function askWorker(worker, type) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => finish(reject, Error('Service Worker 未响应')), messageTimeout);
    function finish(complete, value) {
      clearTimeout(timeout);
      channel.port1.close();
      complete(value);
    }
    channel.port1.onmessage = ({ data }) => finish(resolve, data);
    channel.port1.onmessageerror = error => finish(reject, error);
    try {
      worker.postMessage({ type }, [channel.port2]);
    } catch (error) {
      finish(reject, error);
    }
  });
}

export function initPwaUpdates({ getBlockReason = () => '' } = {}) {
  const workers = globalThis.navigator?.serviceWorker;
  if (!workers) return () => {};

  const firstController = workers.controller;
  let registration;
  let candidate;
  let approval;
  let pendingReload;
  let activationTimeout;
  let notice = '';
  let banner;
  let reloading = false;
  let unlockPage;
  let checking = Boolean(firstController);
  let preparing = false;
  let progress;
  let reconciliation=0;

  function refresh() {
    const update = pendingReload || candidate;
    if (!update && !approval && !checking && !preparing && !notice) {
      banner?.remove();
      banner = undefined;
      return;
    }
    if (!banner) {
      banner = document.createElement('section');
      banner.id = 'app-update';
      banner.className = 'update-banner';
      banner.setAttribute('aria-live', 'polite');
      const label = document.createElement('span');
      const button = document.createElement('button');
      button.type = 'button';
      button.onclick = apply;
      banner.append(label, button);
      document.body.prepend(banner);
    }
    const reason = getBlockReason();
    const version = update?.version ? ' v' + update.version : '';
    const phaseText={reuse:'正在检查本地可复用资源',download:'正在下载',retry:'资源下载失败，正在重试',write:'正在写入缓存',verify:'正在验证完整性',waiting:'等待激活'};
    const waiting=progress?.updatedAt&&Date.now()-progress.updatedAt>20000?' · 仍在等待，单个请求超时后会重试':'';
    const progressText=progress? `${phaseText[progress.phase]||'正在准备新版资源'} · 已处理 ${progress.done||0}/${progress.total||0} · 下载 ${progress.network||0} · 复用 ${progress.reused||0}${waiting}`: '正在准备新版资源';
    const headline = pendingReload ? '新版已接管，准备重新载入' : candidate ? '发现新版本' + version + '，新版资源已准备完成' : preparing ? progressText : checking ? '正在检查更新' : '';
    banner.firstElementChild.textContent = [headline, reason, notice].filter(Boolean).join('。');
    const button = banner.lastElementChild;
    button.disabled = Boolean(approval || reason || reloading || checking || preparing);
    button.textContent = approval ? '正在更新…' : !update ? '重试' : '立即更新';
    banner.dataset.state = approval ? 'applying' : reason ? 'waiting' : preparing ? 'preparing' : checking ? 'checking' : !update ? 'retry' : 'ready';
  }

  function finishApproval(message = '') {
    clearTimeout(activationTimeout);
    approval = undefined;
    unlockPage?.();
    unlockPage = undefined;
    notice = message;
    refresh();
  }

  function reloadWhenSafe() {
    if (reloading || getBlockReason()) return false;
    reloading = true;
    notice = '正在重新载入';
    refresh();
    location.reload();
    return true;
  }

  async function apply() {
    if (!candidate && !pendingReload && registration && !approval && !getBlockReason()) {
      notice='';checking=true;refresh();
      try { await registration.update(); } catch { notice=retryMessage; }
      checking=false;refresh();return;
    }
    if ((!candidate && !pendingReload) || approval || reloading || getBlockReason()) return;
    if (pendingReload) {
      reloadWhenSafe();
      return;
    }
    const { worker } = candidate;
    if (registration?.waiting !== worker) {
      showWaiting();
      return;
    }
    const request = {};
    approval = { worker, request };
    notice = '';
    // Prevent a new action from starting while the worker authorizes this page.
    const page = document.querySelector('main');
    if (page) {
      const wasInert = page.inert;
      page.inert = true;
      unlockPage = () => { page.inert = wasInert; };
    }
    refresh();
    try {
      const reply = await askWorker(worker, 'APPLY_SAFE_UPDATE');
      if (approval?.request !== request || reloading) return;
      if (reply?.status === 'blocked' || reply?.status === 'waiting') {
        finishApproval('请保存所有页面的练习，关闭所有数学打卡页面后重新打开');
      } else if (reply?.status === 'activating') {
        activationTimeout = setTimeout(() => finishApproval(retryMessage), messageTimeout);
      } else {
        finishApproval(retryMessage);
      }
    } catch {
      if (approval?.request === request && !reloading) finishApproval(retryMessage);
    }
  }

  async function showVersion(update) {
    try {
      const release = await askWorker(update.worker, 'GET_RELEASE');
      if (typeof release?.appVersion === 'string') {
        update.version = release.appVersion;
        refresh();
      }
    } catch {
      // The queue may have been superseded. The update button remains retryable.
    }
  }

  function showWaiting() {
    restoreProgress();
  }

  function watchInstalling() {
    const worker=registration.installing;
    preparing=Boolean(firstController && worker && !['installed','activated','redundant'].includes(worker.state));
    worker?.addEventListener('statechange',()=>{
      preparing=Boolean(firstController && !['installed','activated','redundant'].includes(worker.state));
      if(worker.state==='redundant'&&!registration.waiting)if(!notice.startsWith('更新失败：'))notice=retryMessage;
      refresh();showWaiting();restoreProgress();
    });
    refresh();
    showWaiting();
  }

  workers.addEventListener('message', event=>{
    const p=event.data;
    if(p?.type!=='PWA_UPDATE_PROGRESS'||!/^grade7-math-v\d+$/.test(p.cacheVersion||''))return;
    if(event.source!==registration?.installing&&event.source!==registration?.waiting)return;
    restoreProgress();
  });

  workers.addEventListener('controllerchange', () => {
    reconciliation++;
    const worker = workers.controller;
    if (!worker || !firstController || worker === firstController) return;
    pendingReload = { worker, version: candidate?.worker === worker ? candidate.version : '' };
    if (approval?.worker === worker && reloadWhenSafe()) {
      clearTimeout(activationTimeout);
      return;
    }
    finishApproval();
    showVersion(pendingReload);
  });

  async function restoreProgress() {
    const request=++reconciliation;
    try {
      const controller=workers.controller, active=registration?.active, installing=registration?.installing, waiting=registration?.waiting;
      const config=globalThis.MATH_PWA_VERSION;
      if(!registration||!controller||active!==controller||globalThis.__releaseGuard?.valid===false)return;
      const release=await askWorker(controller,'GET_RELEASE');
      if(release?.cacheVersion!==config?.cacheVersion||release?.appVersion!==config?.appVersion)return;
      let nextWorker=waiting||installing, nextRelease=null;
      if(nextWorker){try{nextRelease=await askWorker(nextWorker,'GET_RELEASE')}catch{}}
      const current=Number((config?.cacheVersion||'').match(/-v(\d+)$/)?.[1]||0);
      const candidates=(await caches.keys()).map(name=>({name,version:Number(name.match(/^grade7-math-v(\d+)-staging$/)?.[1]||0)})).filter(item=>item.version>current).sort((a,b)=>b.version-a.version);
      const expected=nextRelease?.cacheVersion;
      const selected=nextWorker?candidates.find(item=>item.name===expected+'-staging'):candidates[0];
      const response=selected?await (await caches.open(selected.name)).match(new URL('./.pwa-update/progress',location.href)):null;
      const saved=response?await response.json():null;
      if(request!==reconciliation||workers.controller!==controller||registration.active!==active||registration.installing!==installing||registration.waiting!==waiting)return;
      if(waiting&&nextRelease?.cacheVersion===expected&&/^grade7-math-v\d+$/.test(expected||'')&&Number(expected.match(/\d+$/)[0])>current){
        notice='资源已校验，请保存练习并关闭旧页面后重新打开';
        progress=saved||undefined;preparing=false;candidate={worker:waiting,version:nextRelease.appVersion};
      }else if(installing&&expected&&saved&&saved.phase!=='failed'&&saved.phase!=='waiting'){
        notice='';progress=saved;preparing=true;
      }else{
        candidate=undefined;progress=undefined;preparing=false;
        notice=!nextWorker&&saved?.phase==='failed'?'更新失败：'+String(saved.reason||'资源不可用'):'';
      }
      refresh();
    }catch(error){console.warn('更新进度暂不可用',error)}
  }
  function attach(found) {
    if (!found) return;
    registration = found;
    registration.addEventListener('updatefound', watchInstalling);
    watchInstalling();
    restoreProgress();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)restoreProgress()});
    globalThis.addEventListener('online', () => {
      registration.update().catch(error => console.warn('离线更新检查失败，继续使用当前版本。', error));
    });
  }

  refresh();
  setInterval(()=>{if(preparing&&progress)refresh()},5000);
  workers.register('./service-worker.js', { updateViaCache: 'none' }).then(found=>{checking=false;attach(found);refresh()}).catch(async error => {
    console.warn('离线更新检查失败，继续使用当前版本。', error);
    checking=false;notice=retryMessage;refresh();
    try {
      attach(await workers.getRegistration());
    } catch {
      // There is no usable registration yet.
    }
  });

  return refresh;
}
