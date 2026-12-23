// Tarayicida Android: sifre kapisi (bizim kodumuz). Bu dosya ve sw.js sifresizdir; sayfanin
// geri kalani (asil kod, motor, Android imaji) siteye AES-256-GCM ile sifrelenmis olarak konur.
// Kilit iki parcalidir: (1) sayfada yazilan kisa sifre, (2) cihaz anahtari: uzun, rastgele, sitede
// ve GitHub'da BULUNMAYAN bir anahtar. Cihaz anahtari bu tarayiciya bir kez, sahibindeki ozel
// baglantiyla (adresin sonunda #anahtar=...; "#" sonrasi sunucuya gonderilmez) tanitilir.
// Akis: sifre -> PBKDF2 -> cihaz anahtariyla HMAC -> anahtar.json'daki sarili veri anahtarini ac ->
// veri anahtarini bu tarayicinin kasasina (IndexedDB, disari aktarilamaz bicimde) koy -> servis
// iscisi dosyalari bu anahtarla cozerek sayfaya verir. Sifre hicbir yere kaydedilmez ve gonderilmez.
const $ = (id) => document.getElementById(id);
const GIRIS = document.querySelector("script[data-giris]")?.dataset.giris;
const KASA = "ak-kasa", KUTU = "anahtar", KAYIT = "dek", CIHAZ = "cihaz";
const onaltiCoz = (m) => new Uint8Array((m.match(/../g) ?? []).map((h) => parseInt(h, 16)));

function kasaAc() {
	return new Promise((tamam, hata) => {
		const i = indexedDB.open(KASA, 1);
		i.onupgradeneeded = () => i.result.createObjectStore(KUTU);
		i.onsuccess = () => tamam(i.result);
		i.onerror = () => hata(i.error);
	});
}
async function kasa(kip, is) {
	const vt = await kasaAc();
	try {
		return await new Promise((tamam, hata) => {
			const t = vt.transaction(KUTU, kip);
			const istek = is(t.objectStore(KUTU));
			t.oncomplete = () => tamam(istek.result);
			t.onerror = t.onabort = () => hata(t.error);
		});
	} finally { vt.close(); }
}
function isaretli(kimlik) {
	try { return localStorage.getItem("ak-hatirla") === kimlik || sessionStorage.getItem("ak-oturum") === kimlik; } catch { return false; }
}

// Adres "#anahtar=<64 onaltilik>" ile bittiyse cihaz anahtari kasaya konur ve adresten silinir.
async function cihaziTanit() {
	const m = /^#anahtar=([0-9a-f]{64})$/i.exec(location.hash);
	if (!m) return;
	history.replaceState(null, "", location.pathname + location.search);
	const anahtar = await crypto.subtle.importKey("raw", onaltiCoz(m[1]), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	await kasa("readwrite", (k) => k.put({ anahtar }, CIHAZ));
}

async function kapidanGec() {
	await cihaziTanit();
	const y = await fetch("./anahtar.json", { cache: "no-cache" });
	if (!y.ok) throw new Error(`anahtar.json: HTTP ${y.status}`);
	const bilgi = await y.json();
	const kayit = await kasa("readonly", (s) => s.get(KAYIT)).catch(() => undefined);
	if (kayit && kayit.kimlik === bilgi.kimlik && isaretli(bilgi.kimlik)) return;
	// Hatirlanmayan (ya da eski anahtara ait) kayit silinir.
	await kasa("readwrite", (s) => s.delete(KAYIT)).catch(() => {});
	const form = $("kapiForm"), giris = $("sifre"), hata = $("kapiHata"), dugme = form.querySelector("button");
	// Kilitler: cihaz anahtari isteyen (kisa sifre) ve istemeyen (uzun sifre). Bu tarayicida
	// cihaz anahtari yoksa yalnizca cihazsiz kilitler denenir.
	const cihaz = (await kasa("readonly", (s) => s.get(CIHAZ)).catch(() => undefined))?.anahtar ?? null;
	const kilitler = (bilgi.kilitler ?? [bilgi]).filter((k) => !k.cihaz || cihaz);
	if (!kilitler.length) {
		giris.disabled = true; dugme.disabled = true; $("hatirla").disabled = true;
		hata.textContent = "Bu tarayıcı henüz tanıtılmamış. Sayfayı, size verilen özel kısayolla bir kez açın.";
		return new Promise(() => { /* kilitli kalir */ });
	}
	giris.focus();
	await new Promise((tamam) => {
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			if (dugme.disabled) return;
			dugme.disabled = true;
			hata.textContent = "Denetleniyor…";
			(async () => {
				const ham = await crypto.subtle.importKey("raw", new TextEncoder().encode(giris.value.trim()), "PBKDF2", false, ["deriveBits"]);
				let dek;
				for (const kilit of kilitler) {
					let k = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: onaltiCoz(kilit.tuz), iterations: kilit.tur, hash: "SHA-256" }, ham, 256);
					if (kilit.cihaz) k = await crypto.subtle.sign("HMAC", cihaz, k);
					const kek = await crypto.subtle.importKey("raw", k, "AES-GCM", false, ["decrypt"]);
					const s = onaltiCoz(kilit.sarili);
					try { dek = await crypto.subtle.decrypt({ name: "AES-GCM", iv: s.subarray(0, 12) }, kek, s.subarray(12)); break; } catch { /* bu kilit degil */ }
				}
				if (!dek) return false;
				const anahtar = await crypto.subtle.importKey("raw", dek, "AES-GCM", false, ["decrypt"]);
				await kasa("readwrite", (kutu) => kutu.put({ kimlik: bilgi.kimlik, anahtar }, KAYIT));
				// "Bu bilgisayarda hatirla": bu tarayicida bir daha sorulmaz; isaretli degilse yalnizca bu sekme.
				try { ($("hatirla").checked ? localStorage : sessionStorage).setItem($("hatirla").checked ? "ak-hatirla" : "ak-oturum", bilgi.kimlik); } catch { /* depolama kapali */ }
				navigator.serviceWorker?.controller?.postMessage({ tur: "anahtar" });
				return true;
			})().then((dogru) => {
				dugme.disabled = false;
				if (!dogru) { hata.textContent = "Şifre yanlış."; giris.select(); return; }
				hata.textContent = ""; giris.value = "";
				tamam();
			}, (h) => { dugme.disabled = false; hata.textContent = `Şifre denetlenemedi: ${h}`; });
		});
	});
}

// Servis iscisi: dosyalari cozer ve sayfanin cok islemcili calismasi icin gereken basliklari
// ekler. Ilk ziyarette isci devreye girdikten sonra sayfanin bir kez yeniden yuklenmesi gerekir.
async function isciyiKur() {
	if (!("serviceWorker" in navigator)) return false;
	await navigator.serviceWorker.register("./sw.js", { scope: "./" });
	await navigator.serviceWorker.ready;
	if (crossOriginIsolated && navigator.serviceWorker.controller) { sessionStorage.removeItem("ak-yenile"); return true; }
	const deneme = Number(sessionStorage.getItem("ak-yenile") ?? 0);
	if (deneme >= 2) return !!navigator.serviceWorker.controller;
	sessionStorage.setItem("ak-yenile", String(deneme + 1));
	if (!navigator.serviceWorker.controller) {
		await Promise.race([
			new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })),
			new Promise((r) => setTimeout(r, 3000)),
		]);
	}
	location.reload();
	return new Promise(() => { /* sayfa yeniden yukleniyor */ });
}

function sorun(baslik, metin) {
	const d = $("durum");
	if (d) { d.textContent = baslik; d.className = "kotu"; }
	if ($("perdeBaslik")) $("perdeBaslik").textContent = baslik;
	if ($("perdeMetin")) $("perdeMetin").textContent = metin;
	$("donen")?.classList.add("gizli");
}

(async () => {
	await kapidanGec();
	document.body.classList.remove("kilitli");
	const isciVar = await isciyiKur().catch(() => false);
	if (!isciVar) {
		sorun("Bu tarayıcıda çalışmıyor", "Bu tarayıcı gereken özelliği (servis işçisi) sunmuyor; gizli pencere olabilir. Masaüstü Chrome ya da Edge'in normal penceresinde deneyin.");
		return;
	}
	// Isci GERCEKTEN araya giriyor mu? Yalitim basligini yalnizca isci ekler. Yerelde 23 Aralik 2026'da
	// yakalandi: isci "etkin" gorundugu halde istekler ona ugramadan dogrudan sunucuya gitti; sayfa
	// sifreli dosyalari cozulmemis aldi ("Invalid or unexpected token"). Sayfa yenilenince duzeldi.
	// Bu yuzden once denetlenir; isci yanit vermiyorsa sayfa bir kez kendiliginden yeniden yuklenir.
	const birKezYenile = async (onbellekAtla) => {
		let denendi = true;
		try { denendi = sessionStorage.getItem("ak-eski") === "1"; sessionStorage.setItem("ak-eski", "1"); } catch { /* depolama kapali: yeniden deneme yok */ }
		if (denendi) return false;
		if (onbellekAtla) { try { await fetch(location.href, { cache: "reload" }); } catch { /* ag yoksa yeniden yukleme de bir sey degistirmez */ } }
		location.reload();
		return true;
	};
	const isciSaglikli = async () => {
		for (let i = 0; i < 4; i++) {
			try {
				const y = await fetch(`./anahtar.json?saglik=${Date.now()}`, { cache: "no-store" });
				if (y.headers.get("cross-origin-embedder-policy")) return true;
			} catch { /* yeniden dene */ }
			await new Promise((r) => setTimeout(r, 350 * (i + 1)));
		}
		return false;
	};
	if (!(await isciSaglikli())) {
		if (await birKezYenile(false)) return;
		sorun("Sayfa hazırlanamadı", "Tarayıcının arka plan işçisi yanıt vermiyor. Sayfayı yenileyin (F5); düzelmezse sekmeyi kapatıp yeniden açın.");
		return;
	}
	if (!GIRIS) throw new Error("sayfa kodu adresi bulunamadı");
	const adres = new URL(GIRIS, location.href).href;
	try { await import(adres); }
	catch (h) {
		// Kod dosyasi yuklenemedi. Iki bilinen neden var ve ikisinde de kodun hicbir satiri calismamistir:
		// (1) isci araya girmedi, dosya cozulmemis geldi (SyntaxError); (2) tarayici sayfanin eski
		// kopyasini saklamis, site ise guncellenmis: eski kod dosyasi artik yok. Sayfa bir kez,
		// tarayicinin sakladigi kopya atlanarak yeniden yuklenir.
		if (await birKezYenile(true)) return;
		throw h;
	}
	try { sessionStorage.removeItem("ak-eski"); } catch { /* onemli degil */ }
})().catch((h) => {
	document.body.classList.remove("kilitli");
	sorun("Sayfa açılamadı", h instanceof Error ? h.message : String(h));
});
