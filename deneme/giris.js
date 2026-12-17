// Şifreli sayfa açıcı. Sayfanın içeriği veri.json'da AES-GCM ile şifreli durur;
// şifreden PBKDF2-SHA256 ile anahtar türetilir. Şifre hiçbir yere gönderilmez.
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const KEY = 'deneme-anahtar';
const $ = (id) => document.getElementById(id);

const veri = await (await fetch('veri.json', { cache: 'no-store' })).json();

async function anahtar(sifre) {
  const temel = await crypto.subtle.importKey('raw', new TextEncoder().encode(sifre), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(veri.tuz), iterations: veri.tekrar, hash: 'SHA-256' },
    temel, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
}

async function ac(key) {
  const acik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(veri.iv) }, key, b64(veri.icerik));
  const { html, js } = JSON.parse(new TextDecoder().decode(acik));
  $('kilit').remove();
  const app = $('app'); app.innerHTML = html; app.hidden = false;
  const taban = new URL('./', location.href).href;
  const url = URL.createObjectURL(new Blob([js.replaceAll('__BASE__', taban)], { type: 'text/javascript' }));
  await import(url);
}

const kayitli = sessionStorage.getItem(KEY);
if (kayitli) {
  try {
    const key = await crypto.subtle.importKey('raw', b64(kayitli), 'AES-GCM', true, ['decrypt']);
    await ac(key);
  } catch { sessionStorage.removeItem(KEY); }
}

$('form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('hata').textContent = ''; $('gir').disabled = true; $('gir').textContent = 'Açılıyor…';
  try {
    const key = await anahtar($('sifre').value);
    if ($('hatirla').checked) {
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
      sessionStorage.setItem(KEY, btoa(String.fromCharCode(...raw)));
    }
    await ac(key);
  } catch (err) {
    if (err && err.name === 'OperationError') $('hata').textContent = 'Şifre yanlış.';
    else $('hata').textContent = 'Açılamadı: ' + (err?.message || err);
    $('gir').disabled = false; $('gir').textContent = 'Aç';
  }
});
