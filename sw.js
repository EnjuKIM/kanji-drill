// 漢字ドリル — 오프라인에서도 열리도록 하는 서비스 워커
// 기록은 여기서 다루지 않습니다 (기록은 아이패드 브라우저 저장소에 따로 저장됨).
const SHELL = 'kanji-shell-v3';
const FONTS = 'kanji-fonts-v1';
const FILES = ['./', './index.html', './kanji.json', './sent.json', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 새 판 확인(?check=)은 저장본을 쓰지 않고 항상 서버에 물어봄
  if (url.origin === self.location.origin && url.searchParams.has('check')) {
    e.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // 앱 화면: 인터넷이 되면 항상 최신판, 안 되면 저장해 둔 판
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(res => { const copy = res.clone(); caches.open(SHELL).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 같은 주소의 한자 데이터·예문·아이콘: 저장본을 바로 쓰고, 뒤에서 새 판으로 갈아둠
  if (url.origin === self.location.origin) {
    e.respondWith(caches.open(SHELL).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req, { cache: 'no-cache' }).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  // 글꼴(Google Fonts · Pretendard): 한 번 받으면 저장해 두고 오프라인에서도 사용
  if (/(^|\.)fonts\.googleapis\.com$|(^|\.)fonts\.gstatic\.com$|^cdn\.jsdelivr\.net$/.test(url.hostname)) {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
