importScripts('./releases/v65/js/version.js');

const config = self.MATH_PWA_VERSION;
const CACHE = config.cacheVersion;
const CACHE_PREFIX = 'grade7-math-v';
const scope = self.registration.scope;
const assets = [
  "./",
  "./index.html",
  "./parent.html",
  "./question-preview.html",
  "./manifest.json",
  "./releases/v65/css/style.css",
  "./releases/v65/js/app.js",
  "./releases/v65/js/ui.js",
  "./releases/v65/js/dashboardCharts.js",
  "./releases/v65/js/attemptPolicy.js",
  "./releases/v65/js/backup.js",
  "./releases/v65/js/choice.js",
  "./releases/v65/js/choiceShuffleReview.js",
  "./releases/v65/js/coverage.js",
  "./releases/v65/js/db.js",
  "./releases/v65/js/factorizedForm.js",
  "./releases/v65/js/formatMath.js",
  "./releases/v65/js/knowledgePoints.js",
  "./releases/v65/js/learningLoop.js",
  "./releases/v65/js/parentDashboard.js",
  "./releases/v65/js/questionBankFix.js",
  "./releases/v65/js/questionEngine.js",
  "./releases/v65/js/questionPreview.js",
  "./releases/v65/js/rationalExpression.js",
  "./releases/v65/js/scoring.js",
  "./releases/v65/js/scoringPolicy.js",
  "./releases/v65/js/statistics.js",
  "./releases/v65/js/updateManager.js",
  "./releases/v65/js/version.js",
  "./releases/v65/js/wrongQuestions.js",
  "./releases/v65/data/questions.json",
  "./releases/v65/data/explanations.json",
  "./releases/v65/data/original-explanations.json",
  "./releases/v65/data/original-images/Q0369-1.png",
  "./releases/v65/data/original-images/Q0370-1.png",
  "./releases/v65/data/original-images/Q0371-1.png",
  "./releases/v65/data/original-images/Q0372-1.png",
  "./releases/v65/data/original-images/Q0372-2.png",
  "./releases/v65/data/original-images/Q0373-1.png",
  "./releases/v65/data/original-images/Q0373-2.png",
  "./releases/v65/data/original-images/Q0374-1.png",
  "./releases/v65/data/original-images/Q0375-1.png",
  "./releases/v65/data/original-images/Q0376-1.png",
  "./releases/v65/data/original-images/Q0377-1.png",
  "./releases/v65/data/original-images/Q0378-1.png",
  "./releases/v65/data/original-images/Q0379-1.png",
  "./releases/v65/data/original-images/Q0380-1.png",
  "./releases/v65/data/original-images/Q0380-2.png",
  "./releases/v65/data/original-images/Q0381-1.png",
  "./releases/v65/data/original-images/Q0382-1.png",
  "./releases/v65/data/original-images/Q0383-1.png",
  "./releases/v65/data/original-images/Q0384-1.png",
  "./releases/v65/data/original-images/Q0385-1.png",
  "./releases/v65/data/original-images/Q0386-1.png",
  "./releases/v65/data/original-images/Q0387-1.png",
  "./releases/v65/data/original-images/Q0387-2.png",
  "./releases/v65/data/original-images/Q0388-1.png",
  "./releases/v65/data/original-images/Q0388-2.png",
  "./releases/v65/data/original-images/Q0389-1.png",
  "./releases/v65/data/original-images/Q0390-1.png",
  "./releases/v65/data/original-images/Q0390-2.png",
  "./releases/v65/data/original-images/Q0391-1.png",
  "./releases/v65/data/original-images/Q0392-1.png",
  "./releases/v65/data/original-images/Q0392-2.png",
  "./releases/v65/data/original-images/Q0393-1.png",
  "./releases/v65/data/original-images/Q0394-1.png",
  "./releases/v65/data/original-images/Q0395-1.png",
  "./releases/v65/data/original-images/Q0395-2.png",
  "./releases/v65/data/original-images/Q0396-1.png",
  "./releases/v65/data/original-images/Q0397-1.png",
  "./releases/v65/data/original-images/Q0397-2.png",
  "./releases/v65/data/original-images/Q0398-1.png",
  "./releases/v65/data/original-images/Q0399-1.png",
  "./releases/v65/data/original-images/Q0400-1.png",
  "./releases/v65/data/original-images/Q0401-1.png",
  "./releases/v65/data/original-images/Q0402-1.png",
  "./releases/v65/data/original-images/Q0402-2.png",
  "./releases/v65/data/original-images/Q0403-1.png",
  "./releases/v65/data/original-images/Q0404-1.png",
  "./releases/v65/data/original-images/Q0405-1.png",
  "./releases/v65/data/original-images/Q0407-1.png",
  "./releases/v65/data/original-images/Q0408-1.png",
  "./releases/v65/data/original-images/Q0411-1.png",
  "./releases/v65/data/original-images/Q0412-1.png",
  "./releases/v65/data/original-images/Q0413-1.png",
  "./releases/v65/data/original-images/Q0163-v071-1.png",
  "./releases/v65/data/original-images/Q0164-v071-1.png",
  "./releases/v65/data/original-images/Q0165-v071-1.png",
  "./releases/v65/data/original-images/Q0166-v071-1.png",
  "./releases/v65/data/original-images/Q0167-v071-1.png",
  "./releases/v65/data/original-images/Q0167-v071-2.png",
  "./releases/v65/data/original-images/Q0204-v071-1.png",
  "./releases/v65/data/original-images/Q0287-v071-1.png",
  "./releases/v65/data/original-images/Q0340-v071-1.png",
  "./releases/v65/data/original-images/Q0361-v071-1.png",
  "./releases/v65/data/original-images/Q0363-v071-1.png",
  "./releases/v65/data/original-images/Q0364-v071-1.png",
  "./releases/v65/data/original-images/Q0365-v071-1.png",
  "./releases/v65/data/original-images/Q0366-v071-1.png",
  "./releases/v65/data/original-images/Q0367-v071-1.png",
  "./releases/v65/data/original-images/Q0368-v071-1.png",
  "./releases/v65/js/explanations.js",
  "./releases/v65/icons/app-icon.svg",
  "./releases/v65/icons/apple-touch-icon.png"
].map(path => new URL(path, scope).href);
const assetSet = new Set(assets);
const clientPin = id => new URL('./.pwa-client/' + id, scope).href;

function releaseNumber(name) {
  if (!name.startsWith(CACHE_PREFIX)) return NaN;
  const suffix = name.slice(CACHE_PREFIX.length);
  return /^\d+$/.test(suffix) ? Number(suffix) : NaN;
}

async function precedingCache() {
  const currentVersion = releaseNumber(CACHE);
  const older = (await caches.keys())
    .filter(name => releaseNumber(name) < currentVersion)
    .sort((a, b) => releaseNumber(b) - releaseNumber(a));
  for (const name of older) {
    const cache = await caches.open(name);
    // A failed install may have created an empty cache for a skipped release.
    if (await cache.match(new URL('./index.html', scope).href)) return name;
  }
}

const progressClients = async payload => {
  const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for (const client of clients) if (client.url.startsWith(scope)) client.postMessage({type:'PWA_UPDATE_PROGRESS',cacheVersion:CACHE,...payload});
};
const noticeKey = new URL('./.pwa-update/pending',scope).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const prepared = new Array(assets.length); let next=0, done=0, failure;
    await progressClients({phase:'download',done,total:assets.length});
    async function download(){
      while (!failure) {
        const index=next++; if(index>=assets.length)return;
        const url=assets[index]; let lastError;
        for(let attempt=1;attempt<=2;attempt++) {
          try {
            const response=await fetch(new Request(url,{cache:'reload'}));
    const requested = new URL(url), final = new URL(response.url || url);
    const html = requested.pathname.endsWith('.html') || requested.pathname.endsWith('/');
    const canonical = requested.pathname.endsWith('.html')
      ? requested.pathname.slice(0, -5) : requested.pathname;
    const expectedPath = final.pathname === requested.pathname || (html && final.pathname === canonical);
    const type = response.headers.get('content-type') || '';
    if (!response.ok || response.type !== 'basic' || final.origin !== requested.origin ||
        !expectedPath || (html && !/^text\/html(?:\s*;|$)/i.test(type)) ||
        (!html && response.redirected)) {
      throw Error('无法安全缓存资源：' + requested.pathname);
    }
    const body = await response.blob();
    if (html) {
      const script = requested.pathname.endsWith('/parent.html') ? './releases/v65/js/parentDashboard.js'
        : requested.pathname.endsWith('/question-preview.html') ? './releases/v65/js/questionPreview.js' : './releases/v65/js/app.js';
      if (!(await body.text()).includes(script)) throw Error('页面内容不匹配：' + requested.pathname);
    }
    // Reconstruct followed HTML responses so navigation can use redirect:manual.
    const headers = new Headers(response.headers);
    headers.delete('content-encoding');
    headers.delete('content-length');
    const safe = new Response(body, {
      status: response.status, statusText: response.statusText, headers
    });
            prepared[index]=[url,safe]; done++;
            await progressClients({phase:'download',done,total:assets.length});
            lastError=null;break;
          } catch(error) { lastError=error; }
        }
        if(lastError){failure=Error(new URL(url).pathname+'：'+lastError.message);return}
      }
    }
    await Promise.all(Array.from({length:Math.min(4,assets.length)},download));
    if(failure)throw failure;
    await progressClients({phase:'verify',done,total:assets.length});
    const previous=await precedingCache();
    const cache=await caches.open(CACHE);
    await Promise.all(prepared.map(([url,response])=>cache.put(url,response)));
    for(const url of assets)if(!await cache.match(url))throw Error('缓存校验失败：'+new URL(url).pathname);
    if(previous)await cache.put(noticeKey,new Response(JSON.stringify({from:previous,to:CACHE}),{headers:{'content-type':'application/json'}}));
    await progressClients({phase:'waiting',done,total:assets.length});
  })().catch(async error => {await progressClients({phase:'failed',reason:String(error.message||error)});console.error('离线资源缓存失败',error);throw error;}));
});

self.addEventListener('activate', event => {
  // Keep the previous shell for any navigation that began during the handoff.
  // No client is claimed here, including on a first visit.
  event.waitUntil((async () => {
    const previous = await precedingCache();
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => {
      return releaseNumber(key) < releaseNumber(CACHE) && key !== previous;
    }).map(key => caches.delete(key)));
  })());
});

async function applyUpdate(source, port) {
  // A new or suspended client can exist immediately after any enumeration.
  // Leave activation to the browser after every old controlled client closes.
  port.postMessage({ status: 'waiting' });
}

self.addEventListener('message', event => {
  const source = event.source;
  const port = event.ports[0];
  if (!port || source?.type !== 'window' || !source.url.startsWith(scope)) return;
  if (event.data?.type === 'GET_RELEASE') {
    port.postMessage({ appVersion: config.appVersion, cacheVersion: CACHE });
  }
  // The v34 page sends SKIP_WAITING and unconditionally reloads on takeover.
  // It must remain controlled by v34 until the browser has released all its clients.
  if (event.data?.type === 'APPLY_SAFE_UPDATE') {
    event.waitUntil(applyUpdate(source, port).catch(() => port.postMessage({ status: 'retry' })));
  }
});

async function serveStatic(event, url) {
  const ownCache = await caches.open(CACHE);
  if (event.request.mode === 'navigate') {
    // Persist the release chosen for this document before returning its HTML,
    // including when another update is about to replace this worker.
    if (event.resultingClientId) {
      await ownCache.put(clientPin(event.resultingClientId), new Response(''));
    }
    const response = await ownCache.match(url);
    // Older caches may contain followed redirects, which are invalid for navigation.
    if (response?.redirected) return new Response(await response.blob(), {status: response.status, statusText: response.statusText, headers: response.headers});
    return response ?? new Response('', { status: 503 });
  }
  if (event.clientId && !await ownCache.match(clientPin(event.clientId))) {
    const previous = await precedingCache();
    if (previous) {
      const previousCache = await caches.open(previous);
      if (await previousCache.match(clientPin(event.clientId))) {
        return await previousCache.match(url) ?? new Response('', { status: 503 });
      }
    }
  }
  return await ownCache.match(url) ?? new Response('', { status: 503 });
}

// Cache Storage here contains program files and document release markers.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const path = url.href.startsWith(scope) ? url.href.slice(scope.length) : '';
  const staticDirectory = /^(?:js|css|data|icons)\//.test(path);
  const versioned=path.match(/^releases\/(v\d+)\//);
  if(versioned){event.respondWith((async()=>{const cache=await caches.open(CACHE_PREFIX+versioned[1].slice(1));return await cache.match(url.href)??new Response('',{status:503})})());return}
  if (assetSet.has(url.href) || staticDirectory) {
    event.respondWith(serveStatic(event, url.href));
  }
});
