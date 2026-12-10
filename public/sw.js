/*
 * Rotable Online 서비스 워커. 등록은 src/features/pwa/components/ServiceWorkerRegister.tsx(개발·운영 모두).
 * 회원마다 내용이 다른 화면·API·사진은 저장(캐시)하지 않는다. 공용 기기에서 다른 사람의 화면이 보이지 않게 하기 위해서다.
 * 인터넷이 끊겨 화면 이동이 실패할 때만 미리 받아 둔 오프라인 안내(/offline.html)를 보여 준다.
 * 웹 푸시: 서버(src/features/push/server/push.ts)가 보낸 { title, body, url, tag, badge } 를 알림으로 띄우고, 누르면 url 을 연다(이미 열린 창이 있으면 그 창으로).
 * badge 는 앱 아이콘 숫자 배지다(받은 알림 목록의 안 읽은 수. member_push_notifications · admin_push_notifications). 지원하는 기기(iOS 16.4+ 설치 앱, 데스크톱 설치 앱)에서만 보인다.
 * 알림을 누르면 notificationId 의 알림을 readApi 로 읽음 처리하고, 응답의 남은 안 읽은 수로 배지를 다시 맞춘다.
 * 이 파일을 바꾸면 CACHE 이름의 숫자를 올린다(예전 저장분을 지운다).
 */
const CACHE       = "rotable-offline-v10";
const OFFLINE_URL = "/offline.html";
const PRECACHE    = [OFFLINE_URL, "/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // 오프라인 안내 화면이 쓰는 로고만 저장분에서 꺼낸다. 나머지는 그대로 네트워크로 보낸다.
  if (request.method === "GET" && PRECACHE.includes(new URL(request.url).pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
  }
});

/** 앱 아이콘 숫자 배지를 맞춘다. 숫자가 없거나 지원하지 않는 기기에서는 아무것도 하지 않는다. */
async function updateBadge(count) {
  if (typeof count !== "number" || !self.navigator.setAppBadge) {
    return;
  }

  try {
    await (count > 0 ? self.navigator.setAppBadge(count) : self.navigator.clearAppBadge());
  } catch {
    // 권한이 없으면 배지 없이 둔다.
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Rotable Online", body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(updateBadge(data.badge));

  event.waitUntil(
    self.registration.showNotification(data.title || "Rotable Online", {
      body:     data.body || "",
      icon:     "/icon-192.png",
      badge:    "/icon-192.png",
      tag:      data.tag,         // 같은 종류의 알림은 하나로 묶는다
      renotify: Boolean(data.tag), // 묶여도 새 알림이 오면 다시 소리·진동으로 알린다(안 하면 두 번째부터 조용히 바뀐다)
      data:     { url: data.url || "/home", notificationId: data.notificationId, readApi: data.readApi },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/home", self.location.origin).href;

  // 누른 알림은 읽음 처리하고 앱 아이콘 뱃지를 남은 안 읽은 수로 맞춘다(서버 응답 data.unread). 실패해도 화면 이동은 계속한다.
  const { notificationId, readApi } = event.notification.data || {};
  if (notificationId && readApi) {
    event.waitUntil(
      fetch(readApi, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: notificationId }) })
        .then((res) => res.json())
        .then((json) => updateBadge(json && json.data ? json.data.unread : undefined))
        .catch(() => undefined),
    );
  }
  // 알림마다 정해진 주소(data.url, src/features/push/domain/push.ts 의 PUSH_MESSAGE)로 연다.
  // 이미 그 주소가 열려 있으면 그 창을 앞으로, 다른 화면이 열려 있으면 그 창을 그 주소로 옮긴다. 옮기지 못하는 브라우저(일부 iOS)는 새로 연다.
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const same    = windows.find((w) => w.url === url);
    if (same) {
      return same.focus();
    }

    const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
    if (open && "navigate" in open) {
      try {
        const moved = await open.navigate(url);
        if (moved) {
          return moved.focus();
        }
      } catch {
        // 아래에서 새로 연다.
      }
    }

    return self.clients.openWindow(url);
  })());
});
