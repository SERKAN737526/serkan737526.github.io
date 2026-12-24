// Tarayicida Android: servis iscisi (bizim kodumuz).
// Uc isi var:
// 1) Yalitim: GitHub Pages yanit basligi ayarlatmiyor. Motor, cok islemcili calismak
//    icin sayfanin "cross-origin isolated" olmasini ister; bu isci sayfanin kendi
//    dosyalarina gereken basliklari ekleyerek bunu saglar.
// 2) Sifre cozme: sitedeki dosyalar (kapi disinda) AES-256-GCM ile sifrelidir. Anahtar,
//    kapidan gecildiginde bu tarayicinin kasasina (IndexedDB) konur; isci dosyalari onunla
//    cozerek sayfaya verir. Anahtari olmayan yalnizca anlamsiz veri gorur.
// 3) Parcali disk: Android imaji 4 MiB'lik sikistirilmis ve sifreli parcalar halinde ayri
//    bir depoda durur (/android-imaj/). Motor ise tek bir disk dosyasindan aralik (Range)
//    ister. Bu isci /android/disk/<ad> adresine gelen aralik isteklerini parcalardan
//    derleyip yanitlar; indirilen (sifreli) parcalari tarayicinin kalici onbelleginde tutar.
const KAPSAM = new URL(self.registration.scope);
const IMAJ = new URL("../android-imaj/", KAPSAM).href;
// Kayit ayri bir depoda durur: GitHub Pages bir siteyi yaklasik 1 GB ile sinirlar.
const KAYIT = new URL("../android-kayit/", KAPSAM).href;
// "hafif": az bellekli bilgisayarlar icin ikinci, kucuk kayit (1024 MB, 2 islemci).
const KAYITLAR = new Set(["anlik", "hafif"]);
const kok = (ad) => (KAYITLAR.has(ad) ? KAYIT : IMAJ);
// "anlik": acik bir telefonun kaydi (anlik goruntu); varsa sayfa telefonu bastan acmak
// yerine bu kayittan surdurur. Disk degil ama ayni parcali, sifreli bicimde durur.
// anlik-3: 22 Aralik 2026'da yeniden alindi (Turkce, animasyonlar kapali, Turkce harf tuslari yuklu).
// anlik-4 (olagan) ve anlik-5 (hafif): 23 Aralik 2026'da AG KARTIYLA yeniden alindi (kart kapali
// halde); internet isteyen ziyaretcide sayfa karti acar, telefon 3-4 saniyede internete cikar.
// anlik-1 (Ingilizce, hazirliksiz ilk kayit) artik kullanilmiyor.
// anlik-6 (olagan) ve anlik-7 (hafif): 24 Aralik 2026'da 540x960 (240 dpi) EKRANLA yeniden alindi
// (yazilim ciziminde kaydirma ~%55 daha akici); ag karti yine kapali halde icinde.
const DISKLER = { sistem: "sistem-2", veri: "veri-2", anlik: "anlik-6", hafif: "anlik-7" };
const ONBELLEK = "android-imaj-3";
// Sifresiz dosyalar (kapi). "deneme" ile baslayanlar yalnizca yerel sinamada vardir.
const ACIK = new Set(["", "index.html", "sw.js", "kapi.js", "anahtar.json", ".nojekyll"]);
const YALITIM = {
	"cross-origin-embedder-policy": "require-corp",
	"cross-origin-opener-policy": "same-origin",
	"cross-origin-resource-policy": "same-origin",
};
// Sayfalarimiz baska sitelerin cercevesinde (iframe) acilmasin. GitHub Pages baslik ayarlatmadigi
// icin bunu da isci ekler; yalnizca belge (sayfa) yanitlarina konur.
const CERCEVE = { "content-security-policy": "frame-ancestors 'self'", "x-frame-options": "SAMEORIGIN" };
const belgeMi = (istek) => istek.mode === "navigate" || istek.destination === "document";
const GOVDESIZ = [101, 204, 205, 304];
const TURLER = {
	js: "text/javascript", mjs: "text/javascript", wasm: "application/wasm", json: "application/json",
	html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", svg: "image/svg+xml",
	txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8", patch: "text/plain; charset=utf-8",
	config: "text/plain; charset=utf-8", sh: "text/plain; charset=utf-8", c: "text/plain; charset=utf-8", rc: "text/plain; charset=utf-8",
};

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
	for (const ad of await caches.keys()) if (ad.startsWith("android-imaj-") && ad !== ONBELLEK) await caches.delete(ad);
	await self.clients.claim();
	void onbellekTemizle();
})()));
self.addEventListener("message", (e) => { if (e.data && e.data.tur === "anahtar") anahtarSozu = undefined; });

self.addEventListener("fetch", (e) => {
	const istek = e.request;
	if (istek.method !== "GET" && istek.method !== "HEAD") return;
	if (istek.cache === "only-if-cached" && istek.mode !== "same-origin") return;
	if (!istek.url.startsWith(KAPSAM.href)) return;
	const yol = decodeURIComponent(new URL(istek.url).pathname.slice(KAPSAM.pathname.length));
	const m = /^disk\/([a-z]+)$/.exec(yol);
	if (m && DISKLER[m[1]]) e.respondWith(disk(m[1], istek));
	else if (ACIK.has(yol) || yol.startsWith("deneme")) e.respondWith(yalit(istek));
	else e.respondWith(sifreli(yol, istek));
});

async function yalit(istek) {
	const y = await fetch(istek);
	if (y.status === 0) return y; // yonlendirme vb.: oldugu gibi
	const b = new Headers(y.headers);
	for (const [k, v] of Object.entries(YALITIM)) b.set(k, v);
	if (belgeMi(istek)) for (const [k, v] of Object.entries(CERCEVE)) b.set(k, v);
	return new Response(GOVDESIZ.includes(y.status) ? null : y.body, { status: y.status, statusText: y.statusText, headers: b });
}

// ---- Anahtar ve sifre cozme ---------------------------------------------------
let anahtarSozu;
function kasadanOku() {
	return new Promise((tamam, hata) => {
		const i = indexedDB.open("ak-kasa", 1);
		i.onupgradeneeded = () => i.result.createObjectStore("anahtar");
		i.onerror = () => hata(i.error);
		i.onsuccess = () => {
			const vt = i.result, t = vt.transaction("anahtar", "readonly"), istek = t.objectStore("anahtar").get("dek");
			t.oncomplete = () => { vt.close(); tamam(istek.result ? istek.result.anahtar : null); };
			t.onerror = t.onabort = () => { vt.close(); hata(t.error); };
		};
	});
}
function anahtar() {
	if (!anahtarSozu) {
		const p = kasadanOku();
		anahtarSozu = p;
		p.then((k) => { if (!k && anahtarSozu === p) anahtarSozu = undefined; }, () => { if (anahtarSozu === p) anahtarSozu = undefined; });
	}
	return anahtarSozu;
}
class Kilitli extends Error {}
async function coz(veri) {
	// Ilk deneme bellekteki anahtarla; olmazsa kasa yeniden okunur (sifre/anahtar degismis olabilir).
	for (let deneme = 0; deneme < 2; deneme++) {
		const k = await anahtar();
		if (!k) throw new Kilitli("kilitli: önce ana sayfadan şifreyle girin");
		try { return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: veri.subarray(0, 12) }, k, veri.subarray(12))); }
		catch (h) { anahtarSozu = undefined; if (deneme) throw new Kilitli("şifre çözülemedi: anahtar bu dosyaya uymuyor"); }
	}
}

// Aralik (Range) ile istenen sifreli dosyalar (yardimci Linux imaji) cozulmus halde bellekte tutulur.
const cozulmus = new Map();
async function sifreli(yol, istek) {
	try {
		const aralik = istek.headers.get("range");
		let p = cozulmus.get(yol);
		if (!p) {
			p = (async () => {
				const u = new URL(istek.url);
				const y = await fetch(u.origin + u.pathname, { cache: "no-cache" }); // icerik degistiyse eski kopya kullanilmasin
				if (!y.ok) return y;
				return coz(new Uint8Array(await y.arrayBuffer()));
			})();
			if (aralik) {
				cozulmus.set(yol, p);
				p.then((v) => { if (v instanceof Response) cozulmus.delete(yol); }, () => cozulmus.delete(yol));
				while (cozulmus.size > 3) cozulmus.delete(cozulmus.keys().next().value);
			}
		}
		const v = await p;
		if (v instanceof Response) {
			const b = new Headers(v.headers);
			for (const [k, d] of Object.entries(YALITIM)) b.set(k, d);
			return new Response(GOVDESIZ.includes(v.status) ? null : await v.clone().arrayBuffer(), { status: v.status, statusText: v.statusText, headers: b });
		}
		const basliklar = { ...YALITIM, ...(belgeMi(istek) ? CERCEVE : {}), "content-type": TURLER[(/\.([a-z0-9]+)$/i.exec(yol) || [])[1]] || "application/octet-stream", "accept-ranges": "bytes" };
		const r = /^bytes=(\d+)-(\d*)$/.exec(aralik ?? "");
		if (r) {
			const a = Number(r[1]), b = Math.min(v.length - 1, r[2] === "" ? v.length - 1 : Number(r[2]));
			if (a > b) return new Response(null, { status: 416, headers: { ...YALITIM, "content-range": `bytes */${v.length}` } });
			Object.assign(basliklar, { "content-range": `bytes ${a}-${b}/${v.length}`, "content-length": String(b - a + 1), "cache-control": "no-store" });
			return new Response(istek.method === "HEAD" ? null : v.slice(a, b + 1), { status: 206, headers: basliklar });
		}
		basliklar["content-length"] = String(v.length);
		return new Response(istek.method === "HEAD" ? null : v, { status: 200, headers: basliklar });
	} catch (h) {
		return new Response(`${yol}: ${h && h.message ? h.message : h}`, { status: h instanceof Kilitli ? 403 : 503, headers: { ...YALITIM, "content-type": "text/plain; charset=utf-8" } });
	}
}

// ---- Parcali disk -----------------------------------------------------------
const listeler = new Map(); // ad -> Promise<liste>
function liste(ad) {
	let p = listeler.get(ad);
	if (!p) {
		p = fetch(`${kok(ad)}${DISKLER[ad]}/liste.json`, { cache: "no-cache" }).then((y) => {
			if (!y.ok) throw new Error(`${ad} listesi: HTTP ${y.status}`);
			return y.json();
		});
		p.catch(() => listeler.delete(ad));
		listeler.set(ad, p);
	}
	return p;
}

let indirilen = 0, hazirdan = 0, sonBildirim = 0, bekleyen = false;
const sayilan = new Set();
let istekler = [];
function bildir() {
	const simdi = Date.now();
	if (simdi - sonBildirim < 400) {
		if (!bekleyen) { bekleyen = true; setTimeout(() => { bekleyen = false; bildir(); }, 450); }
		return;
	}
	sonBildirim = simdi;
	// Artis gonderilir: isci bosta kalinca tarayici onu yeniden baslatir ve sayaclar sifirlanir.
	// "istekler": motorun istedigi araliklar [disk, ilk bayt, son bayt]; sayfa ?olc=1 ile
	// acildiysa bunlari toplar (hangi parca boyutunun ne kadar indirtecegini olcmek icin).
	const ileti = { tur: "indirme", indirilen, hazirdan, istekler };
	indirilen = 0; hazirdan = 0; istekler = [];
	void self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
		for (const c of cs) c.postMessage(ileti);
	});
}

// Kullanilmayan parcalari kalici onbellekten siler (inceleme bulgusu, 23 Aralik 2026): artik
// kullanilmayan klasorler (or. eski kayit anlik-1) ve ayni klasorun eski surumu (?v= farkli).
// Yoksa her kayit yenilemesinde ziyaretcinin tarayicisinda yuzlerce MB birikir, kota dolunca da
// hicbir sey saklanamaz. Yalnizca imaj ve kayit depolarinin adresleri ele alinir.
let temizlendi = false;
async function onbellekTemizle() {
	temizlendi = true;
	const c = await caches.open(ONBELLEK).catch(() => null);
	if (!c) return;
	const gecerli = Object.keys(DISKLER).map((ad) => `${kok(ad)}${DISKLER[ad]}/`);
	const surum = new Map(); // klasor adresi -> gecerli "?v=..." (listesi okunabilen kayitlar icin)
	for (const ad of KAYITLAR) {
		const l = await liste(ad).catch(() => null);
		if (l && l.sha256) surum.set(`${kok(ad)}${DISKLER[ad]}/`, `?v=${l.sha256.slice(0, 16)}`);
	}
	let silinen = 0;
	for (const istek of await c.keys().catch(() => [])) {
		const u = istek.url;
		if (!u.startsWith(IMAJ) && !u.startsWith(KAYIT)) continue;
		const klasor = gecerli.find((g) => u.startsWith(g));
		const v = klasor && surum.get(klasor);
		if (!klasor || (v && !u.endsWith(v))) { await c.delete(istek).catch(() => false); silinen++; }
	}
	if (silinen) console.log(`[sw] onbellekten ${silinen} eski parca silindi`);
}

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function indir(adres) {
	const c = await caches.open(ONBELLEK).catch(() => null);
	if (c) {
		const v = await c.match(adres).catch(() => undefined);
		if (v) return { y: v, hazir: true };
	}
	let hata;
	for (let deneme = 0; deneme < 4; deneme++) {
		if (deneme) await bekle(600 * deneme);
		try {
			const y = await fetch(adres);
			if (!y.ok) { hata = new Error(`${adres}: HTTP ${y.status}`); continue; }
			if (c) void c.put(adres, y.clone()).catch(() => {}); // kota dolarsa onbelleksiz devam
			return { y, hazir: false };
		} catch (h) { hata = h; }
	}
	throw hata;
}

const SIFIR = new Uint8Array(4 * 1048576);
const acik = new Map(); // "ad/i" -> Promise<Uint8Array>; son kullanilan birkac parca bellekte
const EN_COK = 8;
function parca(ad, l, i) {
	const k = `${ad}/${i}`;
	let p = acik.get(k);
	if (p) { acik.delete(k); acik.set(k, p); return p; }
	p = parcaAl(ad, l, i);
	acik.set(k, p);
	p.catch(() => acik.delete(k));
	while (acik.size > EN_COK) acik.delete(acik.keys().next().value);
	return p;
}
async function parcaAl(ad, l, i) {
	const uzunluk = Math.min(l.parca, l.boyut - i * l.parca);
	const d = l.durum[i];
	if (d === "0") return uzunluk <= SIFIR.length ? SIFIR.subarray(0, uzunluk) : new Uint8Array(uzunluk);
	// Kayit ayni klasor adiyla yenilenebilir: adresine icerik ozeti eklenir ki tarayicidaki eski kopya kullanilmasin.
	const ek = KAYITLAR.has(ad) && l.sha256 ? `?v=${l.sha256.slice(0, 16)}` : "";
	const adres = `${kok(ad)}${DISKLER[ad]}/p${String(i).padStart(6, "0")}.bin${ek}`;
	try { return await parcaCoz(ad, l, i, d, uzunluk, await indir(adres)); }
	catch (h) {
		// Cozulemeyen ya da boyu tutmayan parca onbellekte KALMAZ (yoksa o ziyaretci her seferinde
		// ayni bozuk parcayi okur). Bir kez de agdan yeniden denenir.
		const c = await caches.open(ONBELLEK).catch(() => null);
		if (c) await c.delete(adres).catch(() => false);
		try { return await parcaCoz(ad, l, i, d, uzunluk, await indir(adres)); }
		catch (h2) { if (c) await c.delete(adres).catch(() => false); throw h2; }
	}
}
async function parcaCoz(ad, l, i, d, uzunluk, { y, hazir }) {
	let ham = new Uint8Array(await y.arrayBuffer());
	// Ayni parca bellekten dusup yeniden okunursa ikinci kez sayilmaz.
	const k = `${ad}/${i}`;
	if (!sayilan.has(k)) { sayilan.add(k); if (hazir) hazirdan += ham.length; else indirilen += ham.length; bildir(); }
	if (l.sifre) ham = await coz(ham);
	const v = d === "g" ? new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : ham;
	if (v.length !== uzunluk) throw new Error(`${ad} parca ${i}: ${v.length} bayt, beklenen ${uzunluk}`);
	return v;
}

async function disk(ad, istek) {
	try {
		if (!temizlendi) void onbellekTemizle(); // isci yeniden baslatildiysa bir kez daha
		const l = await liste(ad);
		const r = /^bytes=(\d+)-(\d*)$/.exec(istek.headers.get("range") ?? "");
		if (!r) return new Response("Range gerekli", { status: 400, headers: YALITIM });
		const a = Number(r[1]);
		const b = Math.min(l.boyut - 1, r[2] === "" ? l.boyut - 1 : Number(r[2]));
		if (a > b) return new Response(null, { status: 416, headers: { ...YALITIM, "content-range": `bytes */${l.boyut}` } });
		const basliklar = {
			...YALITIM,
			"content-type": "application/octet-stream",
			"content-length": String(b - a + 1),
			"content-range": `bytes ${a}-${b}/${l.boyut}`,
			"accept-ranges": "bytes",
			"cache-control": "no-store",
		};
		// Sabit etiket: motor, yazilabilir diski kayda (anlik goruntu) baglayabilmek icin her
		// araligin ayni icerikten geldigini bu etiketle denetler. Icerigin SHA-256'sidir.
		if (l.sha256) basliklar.etag = `"${l.sha256}"`;
		if (l.ek) basliklar["x-liste-ek"] = JSON.stringify({ ...l.ek, indirme: l.dosyaBayt });
		if (istek.method === "HEAD") return new Response(null, { status: 206, headers: basliklar });
		if (istekler.length < 20000) { istekler.push([ad, a, b]); bildir(); }
		const P = l.parca, i0 = Math.floor(a / P), i1 = Math.floor(b / P);
		const beklenen = [];
		for (let i = i0; i <= i1; i++) beklenen.push(parca(ad, l, i));
		const parcalar = await Promise.all(beklenen);
		const cikti = new Uint8Array(b - a + 1);
		for (let i = i0; i <= i1; i++) {
			const s = Math.max(a, i * P), e = Math.min(b + 1, (i + 1) * P);
			cikti.set(parcalar[i - i0].subarray(s - i * P, e - i * P), s - a);
		}
		return new Response(cikti, { status: 206, headers: basliklar });
	} catch (h) {
		return new Response(`disk ${ad}: ${h && h.message ? h.message : h}`, { status: h instanceof Kilitli ? 403 : 503, headers: YALITIM });
	}
}
