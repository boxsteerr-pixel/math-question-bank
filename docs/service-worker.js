importScripts('./releases/v57/js/version.js');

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
  "./releases/v57/css/style.css",
  "./releases/v57/js/app.js",
  "./releases/v57/js/attemptPolicy.js",
  "./releases/v57/js/backup.js",
  "./releases/v57/js/choice.js",
  "./releases/v57/js/choiceShuffleReview.js",
  "./releases/v57/js/coverage.js",
  "./releases/v57/js/db.js",
  "./releases/v57/js/factorizedForm.js",
  "./releases/v57/js/formatMath.js",
  "./releases/v57/js/knowledgePoints.js",
  "./releases/v57/js/learningLoop.js",
  "./releases/v57/js/parentDashboard.js",
  "./releases/v57/js/questionBankFix.js",
  "./releases/v57/js/questionEngine.js",
  "./releases/v57/js/questionPreview.js",
  "./releases/v57/js/rationalExpression.js",
  "./releases/v57/js/scoring.js",
  "./releases/v57/js/scoringPolicy.js",
  "./releases/v57/js/statistics.js",
  "./releases/v57/js/updateManager.js",
  "./releases/v57/js/version.js",
  "./releases/v57/js/wrongQuestions.js",
  "./releases/v57/data/questions.json",
  "./releases/v57/data/explanations.json",
  "./releases/v57/data/original-explanations.json",
  "./releases/v57/js/explanations.js",
  "./releases/v57/icons/app-icon.svg",
  "./releases/v57/icons/apple-touch-icon.png"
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

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const prepared = [];
    for (const url of assets) {
      const response = await fetch(new Request(url, { cache: 'reload' }));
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
        const script = requested.pathname.endsWith('/parent.html') ? './releases/v57/js/parentDashboard.js'
          : requested.pathname.endsWith('/question-preview.html') ? './releases/v57/js/questionPreview.js' : './releases/v57/js/app.js';
        if (!(await body.text()).includes(script)) throw Error('页面内容不匹配：' + requested.pathname);
      }
      // Reconstruct followed HTML responses so navigation can use redirect:manual.
      const headers = new Headers(response.headers);
      headers.delete('content-encoding');
      headers.delete('content-length');
      const safe = new Response(body, {
        status: response.status, statusText: response.statusText, headers
      });
      prepared.push([url, safe]);
    }
    const cache = await caches.open(CACHE);
    await Promise.all(prepared.map(([url, response]) => cache.put(url, response)));
  })().catch(error => { console.error('离线资源缓存失败', error); throw error; }));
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
  const path = url.href.startsWith(scope) ? url.href.slice(scope.length) : '';
  const staticDirectory = /^(?:js|css|data|icons)\//.test(path);
  const versioned=path.match(/^releases\/(v\d+)\//);
  if(versioned){event.respondWith((async()=>{const cache=await caches.open(CACHE_PREFIX+versioned[1].slice(1));return await cache.match(url.href)??new Response('',{status:503})})());return}
  if (assetSet.has(url.href) || staticDirectory) {
    event.respondWith(serveStatic(event, url.href));
  }
});
