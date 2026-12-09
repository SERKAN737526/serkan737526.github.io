// Fotoform Telefon: galeriden "Paylaş → Fotoform" ile gelen fotoğrafları yakalar.
// Fotoğraflar geçici olarak tarayıcının kendi önbelleğine konur, sayfa açılınca oradan gönderilir.
const KUTU = "fotoform-paylasilan";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "POST" || !u.pathname.endsWith("/fotoform-telefon/paylas")) return;
  e.respondWith((async () => {
    try {
      const form = await e.request.formData();
      const kutu = await caches.open(KUTU);
      let i = 0;
      for (const f of form.getAll("foto")) {
        if (!(f instanceof File) || !f.type.startsWith("image/")) continue;
        await kutu.put(`./bekleyen/${Date.now()}-${i++}`, new Response(f, { headers: { "Content-Type": f.type } }));
      }
    } catch (_) { /* boş paylaşım */ }
    return Response.redirect("./?paylas=1", 303);
  })());
});
