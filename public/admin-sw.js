/* 관리자 앱 서비스 워커(범위 /admin). 회원 앱의 /sw.js 와 따로 동작한다(관리자 화면에서는 범위가 더 좁은 이 워커가 맡는다).
 * 서버(src/features/push/server/push.ts 의 sendPushToAdmins)가 보낸 { title, body, url, tag } 를 알림으로 띄우고, 누르면 url 을 연다. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Rotable(On) Admin", body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Rotable(On) Admin", {
      body:     data.body || "",
      icon:     "/admin-icon-192.png",
      badge:    "/admin-icon-192.png",
      tag:      data.tag,
      renotify: Boolean(data.tag),
      data:     { url: data.url || "/admin" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/admin", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const admin = windows.find((w) => new URL(w.url).pathname.startsWith("/admin"));
      if (admin) {
        await admin.focus();
        if (admin.url !== url && "navigate" in admin) {
          return admin.navigate(url).catch(() => self.clients.openWindow(url));
        }
        return undefined;
      }
      return self.clients.openWindow(url);
    }),
  );
});
