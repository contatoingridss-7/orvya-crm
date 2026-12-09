/* Orvya: aviso de mensagem nova com o app fechado (Web Push).
 * O servidor manda { title, body, url, tag } sem nome de cliente nem texto de mensagem (LGPD).
 * O som é o do próprio aparelho para notificações. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Orvya";
  const tag = data.tag || "orvya";

  event.waitUntil(
    (async () => {
      // Com o Orvya aberto e em foco, o som da própria página já avisa: o aviso do sistema vem em silêncio e some logo.
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const focused = windows.some((c) => c.focused || c.visibilityState === "visible");
      await self.registration.showNotification(title, {
        body: data.body || "Mensagem nova de cliente.",
        tag,
        renotify: true, // cada mensagem nova toca de novo, mesmo na mesma conversa
        silent: focused,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-72.png",
        vibrate: [220, 100, 220],
        data: { url: data.url || "/" },
      });
      if (focused) {
        await new Promise((done) => setTimeout(done, 2500));
        const shown = await self.registration.getNotifications({ tag });
        shown.forEach((n) => n.close());
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Só abre endereços do próprio Orvya; qualquer outro destino cai na tela inicial.
  let url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
  if (url.origin !== self.location.origin) url = new URL("/", self.location.origin);
  const target = url.href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const mine = windows.find((c) => new URL(c.url).origin === self.location.origin);
      if (mine) {
        try {
          await mine.focus();
          await mine.navigate(target);
          return;
        } catch {
          // Janela que não aceita navegar: abre outra.
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
