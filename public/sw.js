// Só notificações: não guarda páginas nem dados no aparelho.
self.addEventListener("push", (e) => {
  const m = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(m.titulo || "Mídia IBN", { body: m.texto || "", icon: "/icones/192", tag: "escala", lang: "pt-BR" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((abas) => {
      const aba = abas.find((a) => new URL(a.url).pathname === "/minha-escala");
      return aba ? aba.focus() : self.clients.openWindow("/minha-escala");
    }),
  );
});
