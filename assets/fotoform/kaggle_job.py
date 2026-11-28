# Foto3D Kaggle işi: /kaggle/input/<veri seti>/ içindeki fotoğraf(lar)dan GLB üretir.
# Kaggle notebook'unda (GPU açık, internet açık) "script" olarak çalışır. Çıktılar /kaggle/working/ altına yazılır:
#   out.glb          şekil (köşe rengi yok)
#   out_textured.glb doku denenip başarılı olduysa
#   result.json      özet / hata / zamanlama günlüğü
# Hız: yalnızca gereken ağırlık dosyaları iş başlar başlamaz indirilir; doku eklentileri ve doku işçisi gereksinim
# kurulumu beklenmeden başlar; şekil modeli arka plan ayırma sürerken yüklenir. İki GPU varsa (Kaggle "T4" makinesi 2×T4 verir) doku ayrı bir işçi süreçte
# ikinci GPU'da yapılır: GPU0 sıradaki şekli üretirken GPU1 bir öncekini boyar.
import json, os, sys, time, glob, subprocess, traceback, threading

# transformers, Kaggle imajındaki TensorFlow/JAX'i de içe aktarmaya çalışır (kullanılmaz; dakikalarca CPU yer,
# doku eklentisi derlemesiyle yarışır). Kapatılır; alt süreçler de bu ortamı devralır.
for _k, _v in (("USE_TF", "0"), ("USE_TORCH", "1"), ("USE_JAX", "0"), ("TRANSFORMERS_NO_TF", "1"),
               ("TF_CPP_MIN_LOG_LEVEL", "3")):
    os.environ.setdefault(_k, _v)

# diffusers içe aktarılırken importlib.metadata.packages_distributions() çağırır: Kaggle imajındaki ~1000 paketin her
# dosyası için yol nesnesi kurar, ~60-100 sn sürüyordu (tanı günlüğünde diffusers/utils/import_utils.py → pathlib).
# Aynı eşlemeyi RECORD / top_level.txt dosyalarını düz metin okuyarak çıkaran hızlı sürüm (sonuç aynı, birkaç sn).
PD_PATCH = r"""
import importlib.metadata as _md, inspect as _insp, collections as _co
def _f3d_packages_distributions():
    out = _co.defaultdict(list)
    for dist in _md.distributions():
        try:
            name = dist.metadata["Name"]
            tl = dist.read_text("top_level.txt")
            if tl:
                tops = set(tl.split())
            else:
                tops = set()
                for line in (dist.read_text("RECORD") or "").splitlines():
                    path = line.split(",", 1)[0].strip()
                    if not path:
                        continue
                    parts = path.split("/")
                    tops.add(parts[0] if len(parts) > 1 else (_insp.getmodulename(path) or path))
                tops = {t for t in tops if "." not in t}         # standart sürümdeki gibi: içe aktarılabilir adlar
            for t in tops:
                out[t].append(name)
        except Exception:
            continue
    return dict(out)
_md.packages_distributions = _f3d_packages_distributions
"""
exec(PD_PATCH)

T0 = time.time()
WORK = "/kaggle/working"
INPUT = "/kaggle/input"
RESULT = {"ok": False, "stage": "start", "log": []}
_LOCK = threading.Lock()
# Site kipi: sitenin istek kutusu (Cloudflare Worker) bu satırı {"api": ..., "token": ...} ile değiştirip işi başlatır.
# İş fotoğrafları kutudan kendisi çeker, modelleri kutuya kendisi yükler. "token" yalnızca bu işe atanmış istekler
# için geçerli tek kullanımlık bir şifredir (Kaggle anahtarı değildir).
SITE = None  # site-yer
SITE_KODLAR = []


def _site_req(method, path, data=None, ctype=None, timeout=120):
    import urllib.request
    req = urllib.request.Request(SITE["api"].rstrip("/") + path, data=data, method=method,
                                 headers={"Authorization": "Bearer " + SITE["token"], "User-Agent": "Fotoform-Kaggle"})
    if ctype:
        req.add_header("Content-Type", ctype)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), r.headers.get("Content-Type") or ""


def _site_hazirla():
    """Atanmış istekleri indirip normal toplu iş girdisi gibi bir klasöre yazar; klasörü döndürür."""
    d = os.path.join(WORK, "site_girdi")
    os.makedirs(d, exist_ok=True)
    body, _ = _site_req("GET", "/is/liste")
    items = []
    for kod in json.loads(body).get("kodlar", []):
        try:
            data, ct = _site_req("GET", f"/is/foto/{kod}")
            ext = ".png" if "png" in ct else ".webp" if "webp" in ct else ".jpg"
            with open(os.path.join(d, kod + ext), "wb") as f:
                f.write(data)
            items.append({"id": kod, "photo": kod + ext})
            SITE_KODLAR.append(kod)
        except Exception as e:  # noqa: BLE001
            log(f"site fotoğrafı alınamadı {kod}: {e}")
    with open(os.path.join(d, "params.json"), "w", encoding="utf-8") as f:
        json.dump({"model": "hunyuan3d2", "texture": True, "steps": 30, "octree_resolution": 256, "fast_shape": True,
                   "max_faces": 40000, "items": items}, f)
    log(f"site kipi: {len(items)} istek")
    return d


def _site_teslim():
    """Her istek için dokulu (yoksa dokusuz) GLB'yi kutuya yükler; olmayanlara hata yazar."""
    for kod in SITE_KODLAR:
        try:
            g = os.path.join(WORK, f"out_{kod}_textured.glb")
            if not os.path.exists(g):
                g = os.path.join(WORK, f"out_{kod}.glb")
            if os.path.exists(g) and os.path.getsize(g) <= 24 * 1024 * 1024:
                with open(g, "rb") as f:
                    _site_req("PUT", f"/is/model/{kod}", f.read(), "model/gltf-binary", timeout=300)
                log(f"site teslim: {kod}")
            else:
                _site_req("PUT", f"/is/durum/{kod}", json.dumps({"durum": "hata",
                          "mesaj": "Bu fotoğraftan model üretilemedi. Tek nesne, iyi ışıkla yeniden deneyin."}).encode(),
                          "application/json")
        except Exception as e:  # noqa: BLE001
            log(f"site teslim başarısız {kod}: {e}")
            try:                                   # ziyaretçi sonsuza dek "işleniyor" görmesin
                _site_req("PUT", f"/is/durum/{kod}", json.dumps({"durum": "hata",
                          "mesaj": "Model hazırlandı ama siteye yüklenemedi. Lütfen yeniden gönderin."}).encode(),
                          "application/json")
            except Exception as e2:  # noqa: BLE001
                log(f"site hata durumu da yazılamadı {kod}: {e2}")


def log(msg):
    line = f"[{time.time()-T0:6.0f}s] {msg}"
    print(line, flush=True)
    with _LOCK:
        RESULT["log"].append(line)
        with open(os.path.join(WORK, "result.json"), "w", encoding="utf-8") as f:
            json.dump(RESULT, f, ensure_ascii=False, indent=1)


_LAST_MARK = [0.0]


def mark(frac, stage):
    """Programın canlı günlükten okuduğu ASCII aşama işareti (Türkçe karakter akışta bozulabilir).
    Değer hiç geri gitmez: yedek yol daha küçük bir değerle başlasa da çubuk ilerlemeye devam eder."""
    frac = max(frac, _LAST_MARK[0])
    _LAST_MARK[0] = frac
    print(f"@@F3D {frac:.2f} {stage}", flush=True)


def sh(cmd):
    log("$ " + cmd)
    t = time.time()
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if r.returncode != 0:
        log(r.stdout[-1500:] + "\n" + r.stderr[-3000:])
        raise RuntimeError(f"komut başarısız: {cmd}")
    log(f"  komut bitti ({time.time()-t:.0f} sn): {cmd[:60]}")
    return r.stdout


WHEELS = "/tmp/f3d_wheels"


def _wheel_key():
    """Derlenmiş doku eklentilerinin geçerli olduğu ortam: torch / Python sürümü, Hunyuan3D kodu, GPU mimarisi."""
    try:
        from importlib.metadata import version
        cc = subprocess.run("nvidia-smi --query-gpu=compute_cap --format=csv,noheader", shell=True,
                            capture_output=True, text=True, timeout=30).stdout.split()
        head = subprocess.run("git -C /kaggle/working/Hunyuan3D-2 rev-parse HEAD", shell=True,
                              capture_output=True, text=True, timeout=30).stdout.strip()
        if not cc or not head:
            return None
        return {"v": 1, "torch": version("torch"), "py": f"{sys.version_info[0]}.{sys.version_info[1]}",
                "hy3d": head, "cc": sorted(set(cc))}
    except Exception as e:  # noqa: BLE001
        log(f"tekerlek anahtarı alınamadı: {type(e).__name__}: {e}")
        return None


def _wheel_cache(key):
    """Girdilerde uyan önbellek klasörü (f3dwhl_meta.json + tekerlekler) ya da None."""
    if not key:
        return None
    for m in glob.glob(f"{INPUT}/**/f3dwhl_meta.json", recursive=True):
        try:
            meta = json.load(open(m, encoding="utf-8"))
        except Exception:  # noqa: BLE001
            continue
        if meta == key:
            os.makedirs(WHEELS + "_in", exist_ok=True)
            d = os.path.dirname(m)
            for f in glob.glob(os.path.join(d, "f3dwhl_*.whl")):     # pip, tekerlek adının özgün olmasını ister
                dst = os.path.join(WHEELS + "_in", os.path.basename(f)[len("f3dwhl_"):])
                if not os.path.exists(dst):
                    os.symlink(f, dst)
            log("doku eklentisi önbelleği uyuyor")
            return WHEELS + "_in"
        log(f"doku eklentisi önbelleği bu makineye uymuyor (önbellek {meta}, makine {key}); derlenecek")
    return None


def background(name, fn):
    """Arka plan işi: hata ana akışı durdurmaz (ana akış gerekirse aynı işi kendisi yapar)."""
    def run():
        t = time.time()
        try:
            fn()
            log(f"arka plan tamam: {name} ({time.time()-t:.0f} sn)")
        except Exception as e:  # noqa: BLE001
            log(f"arka plan hatası ({name}): {type(e).__name__}: {str(e)[:200]}")
    th = threading.Thread(target=run, name=name, daemon=True)
    th.start()
    return th


# İkinci GPU'daki doku işçisi (ayrı süreç; CUDA_VISIBLE_DEVICES=1). Ana süreçle dosya kuyruğuyla haberleşir:
#   <D>/<anahtar>.job  → ana süreç yazar (ağ .ply, RGBA görüntü .png, çıktı yolu)
#   <D>/<anahtar>.done → işçi yazar (ok / hata / süre)
#   <D>/builds_ok | builds_fail → ana süreç, doku eklentileri derlenince
#   <D>/END → ana süreç, tüm şekiller kuyruğa girince; işçi kuyruğu bitirip çıkar
TEX_WORKER_SRC = r"""
import os, sys, json, time, glob, traceback
exec(sys.argv[3]) if len(sys.argv) > 3 else None     # hızlı packages_distributions (ana süreçle aynı yama)
T = time.time()
D, SUBS = sys.argv[1], sys.argv[2].split(",")


def wlog(m):
    print(f"[doku-isci {time.time()-T:6.0f}s] {m}", flush=True)


def status(**kw):
    p = os.path.join(D, "worker_status.json")
    try:
        old = json.load(open(p, encoding="utf-8"))
    except Exception:
        old = {}
    old.update(kw)
    old["t"] = round(time.time() - T)
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(old, f)
    os.replace(p + ".tmp", p)


status(state="waiting_builds")
NEED = ("builds_ok", "reqs_ok", "paint_ready")      # derleme, gereksinim kurulumu, doku ağırlıkları
while not all(os.path.exists(os.path.join(D, n)) for n in NEED):
    if os.path.exists(os.path.join(D, "builds_fail")):
        status(state="build_fail")
        wlog("doku eklentisi derlemesi basarisiz")
        sys.exit(2)
    time.sleep(1)
status(wait_s=round(time.time() - T))
wlog(f"hazirliklar tamam ({time.time()-T:.0f} sn bekleme)")
import site, importlib
importlib.invalidate_caches()
for sp in site.getsitepackages():
    for egg in glob.glob(os.path.join(sp, "*.egg")):
        if egg not in sys.path:
            sys.path.append(egg)
sys.path.insert(0, "/kaggle/working/Hunyuan3D-2")
status(state="loading")
t = time.time()
try:
    import torch, trimesh
    from PIL import Image
    from hy3dgen.texgen import Hunyuan3DPaintPipeline
except Exception:
    status(state="import_fail", error=traceback.format_exc()[-1500:])
    wlog(traceback.format_exc())
    sys.exit(3)
paint = None
for sub in SUBS:
    try:
        paint = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2", subfolder=sub)
        break
    except Exception as e:
        wlog(("doku modeli yuklenemedi (" + sub + "): " + repr(e))[:400])
if paint is None:
    status(state="load_fail")
    sys.exit(4)
gpu = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "-"
status(state="ready", load_s=round(time.time() - t), gpu=gpu)
wlog(f"doku modeli hazir ({time.time()-t:.0f} sn) {gpu}")
done = set()
while True:
    jobs = sorted(j for j in glob.glob(os.path.join(D, "*.job")) if j not in done)
    if not jobs:
        if not os.path.exists(os.path.join(D, "END")):
            time.sleep(1)
            continue
        # END, tüm iş dosyaları yazıldıktan SONRA yazılır: END görülünce son bir kez bak
        jobs = sorted(j for j in glob.glob(os.path.join(D, "*.job")) if j not in done)
        if not jobs:
            break
    for j in jobs:
        done.add(j)
        res = {"key": os.path.basename(j)[:-4]}
        t1 = time.time()
        try:
            spec = json.load(open(j, encoding="utf-8"))
            mesh = trimesh.load(spec["mesh"], force="mesh", process=False)
            img = Image.open(spec["image"]).convert("RGBA")
            tex = paint(mesh, image=img)
            tex.export(spec["out"])
            res.update(ok=True, seconds=round(time.time() - t1))
        except Exception as e:
            res.update(ok=False, error=f"{type(e).__name__}: {str(e)[:300]}", tb=traceback.format_exc()[-1500:])
        with open(j[:-4] + ".done.tmp", "w", encoding="utf-8") as f:
            json.dump(res, f)
        os.replace(j[:-4] + ".done.tmp", j[:-4] + ".done")
        wlog(f"{res['key']}: {'tamam' if res.get('ok') else res.get('error')} ({time.time()-t1:.0f} sn)")
status(state="finished")
"""


try:
    # 1) Parametreler ve fotoğraflar
    params = {}
    for r, ds, fs in os.walk(INPUT):
        log(f"girdi: {r} -> {fs[:6]}")
    found = glob.glob(f"{INPUT}/**/params.json", recursive=True)
    if SITE:
        found = [os.path.join(_site_hazirla(), "params.json")]
    job_dir = INPUT
    if found:
        params = json.load(open(found[0], encoding="utf-8"))
        job_dir = os.path.dirname(found[0])
    photos = sorted(f for f in glob.glob(f"{job_dir}/**/*", recursive=True)
                    if f.lower().endswith((".jpg", ".jpeg", ".png", ".webp")) and "input_rgba" not in f)
    angles = params.get("angles", {})
    model = params.get("model", "hunyuan3d2")           # hunyuan3d2 | hunyuan3d21 | hunyuan3d2mini | hunyuan3d2mv
    want_texture = bool(params.get("texture", False))
    steps = int(params.get("steps", 30))
    octree = int(params.get("octree_resolution", 256))
    max_faces = int(params.get("max_faces", 40000))
    log(f"foto={len(photos)} model={model} doku={want_texture} steps={steps}")
    if not photos:
        raise RuntimeError("fotoğraf yok")
    multi = model == "hunyuan3d2mv" and len(photos) > 1
    if multi:
        SHAPE = ("tencent/Hunyuan3D-2mv", "hunyuan3d-dit-v2-mv-turbo")
    elif model == "hunyuan3d21":
        # Hunyuan3D-2.1 şekli (daha keskin ayrıntı; T4'te ~7,6 GB, ~110 sn). 2.1 dokusu ~21 GB ister, T4'e sığmaz:
        # doku yine 2.0 boyacısıyla yapılır.
        SHAPE = ("tencent/Hunyuan3D-2.1", "hunyuan3d-dit-v2-1")
    elif model == "hunyuan3d2mini":
        SHAPE = ("tencent/Hunyuan3D-2mini", "hunyuan3d-dit-v2-mini")
    else:
        SHAPE = ("tencent/Hunyuan3D-2", "hunyuan3d-dit-v2-0")
    # Hızlı şekil: turbo ağ (5-8 adımda aynı işi yapar; ince ayrıntı biraz yumuşar). Taslak/düşük kalitede istenir.
    fast_shape = bool(params.get("fast_shape", False)) and SHAPE[1] in ("hunyuan3d-dit-v2-0", "hunyuan3d-dit-v2-mini")
    if fast_shape:
        SHAPE = (SHAPE[0], SHAPE[1] + "-turbo")
        steps = max(5, min(steps, 8))
        log(f"hızlı şekil: {SHAPE[1]}, {steps} adım")
    # FlashVDM: hacim çözümleme (yüzey çıkarma) hızlı kod yoluyla (~8 kat hızlı, sonuç neredeyse aynı); 2.1'de yok
    FLASH_VAE = {"tencent/Hunyuan3D-2": ("tencent/Hunyuan3D-2", "hunyuan3d-vae-v2-0-turbo"),
                 "tencent/Hunyuan3D-2mv": ("tencent/Hunyuan3D-2", "hunyuan3d-vae-v2-0-turbo"),
                 "tencent/Hunyuan3D-2mini": ("tencent/Hunyuan3D-2mini", "hunyuan3d-vae-v2-mini-turbo")}.get(SHAPE[0])
    if params.get("flashvdm", True) is False:
        FLASH_VAE = None
    PAINT_SUBS = ("hunyuan3d-paint-v2-0-turbo", "hunyuan3d-paint-v2-0")
    V21 = SHAPE[0].endswith("2.1")
    SHAPE_FILE = "model.fp16.ckpt" if V21 else "model.fp16.safetensors"

    # Arka plan ayırma AYRI ALT SÜREÇTE çalışır: model (BiRefNet ~1 GB) ve onnxruntime belleği süreç bitince
    # tamamen iade edilir (aynı süreçte kalınca doku adımında RAM taşıyordu), şekil ağırlıkları inerken paralel ilerler.
    # Lisans: BiRefNet MIT (onnx-community kopyası HF'ten), yedekler IS-Net / U²-Net Apache-2.0.
    # rembg'in varsayılanı BRIA RMBG-2.0 (CC BY-NC, ticari değil) kullanılmaz.
    RGBA_DIR = "/tmp/f3d_rgba"                     # çıktı klasörü dışında: kullanıcı fotoğrafları Kaggle çıktısında kalmaz
    os.makedirs(RGBA_DIR, exist_ok=True)
    REMBG_SCRIPT = "/tmp/f3d_rembg.py"
    open(REMBG_SCRIPT, "w", encoding="utf-8").write(r"""
import sys, os, json, time
t = time.time()
out_dir, photos = sys.argv[1], sys.argv[2:]
info = {"model": None, "providers": None, "errors": []}
try:
    import torch  # noqa: F401  CUDA/cuDNN kitaplıklarını sürece yükler (onnxruntime-gpu bunları kullanır)
except Exception as e:
    info["errors"].append("torch: " + repr(e)[:200])   # torch olmadan da CPU/GPU ONNX çalışabilir
try:
    import onnxruntime as ort
    info["ort"] = ort.__version__
    info["available"] = ort.get_available_providers()
    if hasattr(ort, "preload_dlls"):
        try:
            ort.preload_dlls()
        except Exception as e:
            info["errors"].append("preload_dlls: " + repr(e)[:300])
except Exception as e:
    info["errors"].append("import: " + repr(e)[:300])
import numpy as np
from PIL import Image
gpu = "CUDAExecutionProvider" in (info.get("available") or [])
# cuDNN'in ilk çalıştırmada tüm algoritmaları denemesi (EXHAUSTIVE) dakikalar sürebilir; sezgisel arama yeterli.
cuda_opts = [("CUDAExecutionProvider", {"cudnn_conv_algo_search": "HEURISTIC"}), "CPUExecutionProvider"]


def birefnet_cutout(session, img):
    iname = session.get_inputs()[0].name
    im = img.convert("RGB")
    x = np.asarray(im.resize((1024, 1024), Image.Resampling.LANCZOS), dtype=np.float32)
    x = x / max(float(x.max()), 1e-6)
    x = (x - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    out = session.run(None, {iname: x})[0]
    pred = out[:, 0] if out.ndim == 4 else out
    if float(pred.min()) < 0.0 or float(pred.max()) > 1.0:
        pred = 1.0 / (1.0 + np.exp(-pred))
    pred = np.squeeze(pred)
    mi, ma = float(pred.min()), float(pred.max())
    pred = (pred - mi) / max(ma - mi, 1e-6)
    mask = Image.fromarray((pred * 255).astype("uint8"), mode="L").resize(im.size, Image.Resampling.LANCZOS)
    rgba = im.convert("RGBA")
    rgba.putalpha(mask)
    return rgba


info["per_photo_s"] = []
done = False


def own_cutout(p):
    # Programda akıllı seçimle ayrılmış (saydam arka planlı) görüntü: arka plan silme atlanır.
    try:
        im = Image.open(p)
        if im.mode in ("RGBA", "LA") or "transparency" in im.info:
            a = np.asarray(im.convert("RGBA").getchannel("A"))
            if (a < 128).mean() > 0.02:
                return im.convert("RGBA")
    except Exception:
        pass
    return None


own = {}
for p in photos:
    im = own_cutout(p)
    if im is not None:
        im.save(os.path.join(out_dir, os.path.basename(p) + ".png"), format="PNG")
        own[p] = True
info["own_cutouts"] = len(own)
photos = [p for p in photos if p not in own]
if not photos:
    done = True
# 1) BiRefNet, Hugging Face kopyası (onnx-community/BiRefNet-ONNX, MIT): HF CDN'den hızlı iner.
try:
    if done:
        raise StopIteration("tüm görüntüler programda seçilmiş")
    from huggingface_hub import hf_hub_download
    path = hf_hub_download("onnx-community/BiRefNet-ONNX", "onnx/model.onnx")
    info["download_s"] = round(time.time() - t)
    try:
        sess = ort.InferenceSession(path, providers=cuda_opts if gpu else ["CPUExecutionProvider"])
    except Exception as e:
        info["errors"].append("cuda oturumu: " + repr(e)[:200])
        sess = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
    info["model"] = "birefnet (onnx-community, MIT)"
    info["providers"] = sess.get_providers()
    info["load_s"] = round(time.time() - t)
    for p in photos:
        t1 = time.time()
        dst = os.path.join(out_dir, os.path.basename(p) + ".png")
        birefnet_cutout(sess, Image.open(p)).save(dst + ".tmp", format="PNG")
        os.replace(dst + ".tmp", dst)
        info["per_photo_s"].append(round(time.time() - t1, 1))
    done = True
    del sess
except StopIteration:
    pass
except Exception as e:
    info["errors"].append("hf birefnet: " + repr(e)[:300])
# 2) Yedek: rembg (BiRefNet GitHub kopyası, IS-Net, U²-Net). BRIA RMBG-2.0 (CC BY-NC) kullanılmaz.
if not done:
    from rembg import new_session, remove
    sess = None
    for name in ("birefnet-general", "isnet-general-use", "u2net"):
        for kw in ([{"providers": cuda_opts}] if gpu else []) + [{}]:
            try:
                sess = new_session(name, **kw)
                info["model"] = "rembg:" + name
                break
            except Exception as e:
                info["errors"].append(name + ": " + repr(e)[:300])
        if sess is not None:
            break
    try:
        info["providers"] = sess.inner_session.get_providers()
    except Exception:
        pass
    info["load_s"] = round(time.time() - t)
    for p in photos:
        t1 = time.time()
        out = remove(Image.open(p).convert("RGB"), session=sess, bgcolor=[255, 255, 255, 0])
        dst = os.path.join(out_dir, os.path.basename(p) + ".png")
        out.save(dst + ".tmp", format="PNG")
        os.replace(dst + ".tmp", dst)
        info["per_photo_s"].append(round(time.time() - t1, 1))
info["seconds"] = round(time.time() - t)
json.dump(info, open(os.path.join(out_dir, "info.json"), "w"))
""")

    def needs_rembg(path):
        try:
            from PIL import Image as _I
            im = _I.open(path)
            if im.mode in ("RGBA", "LA") and im.convert("RGBA").getextrema()[3][0] < 255:
                return False                      # zaten saydam: arka plan modeli gerekmez
        except Exception:  # noqa: BLE001
            pass
        return True

    # Ağırlıklar yalnızca GEREKEN dosyalarla indirilir (ölçüm 15 Ekim: klasörlerin tamamı ~43 GB,
    # gereken ~20 GB). Hunyuan yükleyicileri HY3DGEN_MODELS/<repo>/<alt klasör> varsa indirme yapmadan oradan okur.
    #   şekil: config.yaml + model.fp16.safetensors (yükleyici varsayılanı use_safetensors=True, variant=fp16)
    #   doku : delight klasörü + paint klasörü; paint UNet'i diffusion_pytorch_model.bin'den yüklenir (unet/modules.py),
    #          aynı klasördeki .safetensors kopyası (3,7 GB) kullanılmaz.
    MODELS = "/tmp/f3d_models"
    os.environ["HY3DGEN_MODELS"] = MODELS
    TEXQ = "/tmp/f3d_tex"
    os.makedirs(TEXQ, exist_ok=True)
    READY = {k: threading.Event() for k in ("shape", "paint")}
    DL_OK = {}

    def _snap(repo, allow=None, ignore=None):
        # Ayrı süreçte ve düşük öncelikte: ~10 GB indirme, şekil kodunun içe aktarılmasıyla (~2 dk sürüyordu) yarışmasın.
        code = ("import sys, json; from huggingface_hub import snapshot_download as s; a = json.loads(sys.argv[1]); "
                "s(repo_id=a[0], allow_patterns=a[1], ignore_patterns=a[2], local_dir=a[3])")
        # En düşük disk/işlemci önceliği: şekil kodunun içe aktarılması (binlerce küçük dosya okur) beklemesin
        pre = ["ionice", "-c", "3", "nice", "-n", "15"] if os.path.exists("/usr/bin/ionice") else []
        r = subprocess.run(pre + [sys.executable, "-c", code, json.dumps([repo, allow, ignore, os.path.join(MODELS, repo)])],
                           capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError((r.stderr or "")[-400:])

    def _drop(repo, sub):
        # yarım kalan yerel klasör yükleyiciyi yanıltmasın: silinince yükleyici kendisi indirir (eski yol)
        import shutil
        shutil.rmtree(os.path.join(MODELS, repo, sub), ignore_errors=True)

    def download_all():
        try:
            _download_all()
        finally:                                   # beklenmeyen hata olsa da bekleyenler takılmasın
            READY["shape"].set()
            READY["paint"].set()
            open(os.path.join(TEXQ, "paint_ready"), "w").close()

    def _download_all():
        t = time.time()
        try:
            from huggingface_hub import hf_hub_download
            hf_hub_download("onnx-community/BiRefNet-ONNX", "onnx/model.onnx")   # alt süreç aynı önbellekten okur
            log(f"arka plan modeli indi ({time.time()-t:.0f} sn)")
        except Exception as e:  # noqa: BLE001
            log(f"arka plan modeli önceden indirilemedi: {type(e).__name__}: {str(e)[:200]}")
        try:
            _snap(SHAPE[0], allow=[f"{SHAPE[1]}/config.yaml", f"{SHAPE[1]}/{SHAPE_FILE}"])
            if not os.path.exists(os.path.join(MODELS, SHAPE[0], SHAPE[1], SHAPE_FILE)):
                log("şekil klasöründe beklenen dosya yok; klasörün tamamı indiriliyor")
                _snap(SHAPE[0], allow=[f"{SHAPE[1]}/*"])
            if FLASH_VAE:
                try:
                    _snap(FLASH_VAE[0], allow=[f"{FLASH_VAE[1]}/config.yaml", f"{FLASH_VAE[1]}/model.fp16.safetensors"])
                except Exception as e:  # noqa: BLE001  (FlashVDM yükleyicisi gerekirse kendisi indirir)
                    log(f"hızlı çözücü ağırlıkları önceden indirilemedi: {type(e).__name__}: {str(e)[:160]}")
            DL_OK["shape"] = True
            log(f"şekil ağırlıkları hazır ({time.time()-t:.0f} sn)")
        except Exception as e:  # noqa: BLE001
            DL_OK["shape"] = False
            _drop(SHAPE[0], SHAPE[1])
            log(f"şekil ağırlıkları indirilemedi, yükleyici kendisi indirecek: {type(e).__name__}: {str(e)[:200]}")
        READY["shape"].set()
        if want_texture:
            try:
                _snap("tencent/Hunyuan3D-2", allow=["hunyuan3d-delight-v2-0/*"])
                _snap("tencent/Hunyuan3D-2", allow=[f"{PAINT_SUBS[0]}/*"],
                      ignore=[f"{PAINT_SUBS[0]}/unet/diffusion_pytorch_model.safetensors", "*.md", "*.gitattributes"])
                DL_OK["paint"] = True
                log(f"doku ağırlıkları hazır ({time.time()-t:.0f} sn)")
            except Exception as e:  # noqa: BLE001
                DL_OK["paint"] = False
                _drop("tencent/Hunyuan3D-2", "hunyuan3d-delight-v2-0")
                _drop("tencent/Hunyuan3D-2", PAINT_SUBS[0])
                log(f"doku ağırlıkları indirilemedi, yükleyici kendisi indirecek: {type(e).__name__}: {str(e)[:200]}")


    # 2) Kurulum (Hunyuan3D-2). Sıra kısaltıldı: kod klonu + küçük paketler → doku eklentileri derlemesi ve doku
    # işçisi hemen başlar; büyük gereksinim kurulumu bunlarla paralel sürer.
    RESULT["stage"] = "install"
    mark(0.20, "install")

    if not os.path.isdir("/kaggle/working/Hunyuan3D-2"):
        sh("cd /kaggle/working && (mkdir Hunyuan3D-2 && cd Hunyuan3D-2 && git init -q && git remote add origin https://github.com/Tencent-Hunyuan/Hunyuan3D-2.git && git fetch -q --depth 1 origin f8db63096c8282cb27354314d896feba5ba6ff8a && git checkout -q FETCH_HEAD) || (rm -rf Hunyuan3D-2 && git clone -q --depth 1 https://github.com/Tencent-Hunyuan/Hunyuan3D-2.git)")   # denenmiş sürüm (2026-11-27); bulunamazsa en son
    if V21 and not os.path.isdir("/kaggle/working/Hunyuan3D-2.1"):
        sh("cd /kaggle/working && (mkdir Hunyuan3D-2.1 && cd Hunyuan3D-2.1 && git init -q && git remote add origin https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1.git && git fetch -q --depth 1 origin 82920d643c0dc2f7bfd7255f45f62d386edfe60c && git checkout -q FETCH_HEAD) || (rm -rf Hunyuan3D-2.1 && git clone -q --depth 1 https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1.git)")   # denenmiş sürüm (2026-11-27); bulunamazsa en son
    # Yeni diffusers sürümleri yerel özel boru hattı (hunyuanpaint) için trust_remote_code ister; Hunyuan yükleyicisi geçirmiyor → yama
    mv = "/kaggle/working/Hunyuan3D-2/hy3dgen/texgen/utils/multiview_utils.py"
    try:
        src = open(mv, encoding="utf-8").read()
        if "trust_remote_code" not in src:
            src = src.replace("custom_pipeline=custom_pipeline_path, torch_dtype=torch.float16)",
                              "custom_pipeline=custom_pipeline_path, torch_dtype=torch.float16, trust_remote_code=True)")
            open(mv, "w", encoding="utf-8").write(src)
            log("multiview_utils yamalandı (trust_remote_code)")
    except Exception as e:  # noqa: BLE001
        log(f"yama atlandı: {e}")
    # onnxruntime-gpu, PyTorch'un CUDA ana sürümüyle eşleşmeli: 1.27+ CUDA 13 ister, ≤1.26 CUDA 12 ile derlenmiştir.
    # (Eşleşmezse "libcublas.so.13 bulunamadı" ile CPU'ya düşer ve arka plan ayırma ~5 dk sürer.)
    ort_pkg = "onnxruntime-gpu"
    try:
        from importlib.metadata import version as _pkg_version
        tv = _pkg_version("torch")                      # ör. "2.11.0+cu128"
        cu = tv.split("+cu")[1] if "+cu" in tv else ""
        if cu.startswith("12"):
            ort_pkg = "'onnxruntime-gpu>=1.22,<1.27'"
        log(f"torch paketi {tv} → {ort_pkg}")
    except Exception as e:  # noqa: BLE001
        log(f"torch sürümü okunamadı ({e}); onnxruntime-gpu sabitlenmedi")
    # Küçük paketler + Hunyuan gereksinimleri tek pip çağrısında. Yalnızca demo için gereken paketler (gradio,
    # fastapi, uvicorn) ve CPU onnxruntime atlanır; torch/torchvision Kaggle'da kurulu. xatlas/pygltflib yalnızca
    # doku adımında gerekir ve arka planda düşük öncelikle kurulur.
    sh("cd /kaggle/working/Hunyuan3D-2 && grep -v -E '^(gradio|fastapi|uvicorn|rembg|onnxruntime|torch|torchvision|xatlas|pygltflib)\\b' requirements.txt > req_f3d.txt"
       f" && pip install -q trimesh pymeshlab rembg {ort_pkg} psutil ninja pybind11 omegaconf einops -r req_f3d.txt 2>&1 | tail -2"
       " && pip install -q --no-deps -e . 2>&1 | tail -2")

    rembg_targets = [p for p in photos if needs_rembg(p)]
    rembg_proc = None
    if rembg_targets:
        rembg_proc = subprocess.Popen([sys.executable, REMBG_SCRIPT, RGBA_DIR] + rembg_targets,
                                      stdout=open(os.path.join(WORK, "rembg.log"), "w"), stderr=subprocess.STDOUT)
        log(f"arka plan ayırma alt süreçte başladı ({len(rembg_targets)} fotoğraf)")
    sys.path.insert(0, "/kaggle/working/Hunyuan3D-2")
    if V21:
        sys.path.insert(0, "/kaggle/working/Hunyuan3D-2.1/hy3dshape")

    # Az sistem belleği (Colab ücretsiz ~12 GB; Kaggle 30 GB): tek derleme işi + ağırlıklar mmap ile (tam kopya yok)
    LOW_RAM = os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") < 20 * 1024 ** 3
    if LOW_RAM:
        import torch as _t
        _orig_load = _t.load

        def _mmap_load(*a, **k):
            k.setdefault("mmap", True)
            try:
                return _orig_load(*a, **k)
            except Exception:  # noqa: BLE001  eski biçim (zip değil) mmap desteklemez
                k.pop("mmap", None)
                return _orig_load(*a, **k)
        _t.load = _mmap_load
        log("az bellek: derleme tek iş, torch.load mmap")

    # transformers 5.x DINOv2 ağırlık adlarını değiştirdi (query → q_proj): Hunyuan3D koşullayıcısı yüklenemiyor
    try:
        import importlib.metadata as _md
        if int(_md.version("transformers").split(".")[0]) >= 5:
            # tutarlı üçlü: transformers 4.x, onunla uyumlu hub ve diffusers (tek tek düşürünce resolve_revision hatası)
            sh(f"{sys.executable} -m pip install -q 'transformers>=4.48,<5' 'huggingface_hub>=0.30,<1.0' 'diffusers>=0.32,<0.36' 2>&1 | tail -3")
    except Exception as _e:  # noqa: BLE001
        log(f"transformers sürüm denetimi atlandı: {_e}")

    def shape_pipeline_cls():
        if V21:
            from hy3dshape.pipelines import Hunyuan3DDiTFlowMatchingPipeline as _P
        else:
            from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline as _P
        if LOW_RAM and not getattr(_P, "_f3d_lowram", False):
            # 3,3 milyar parametre CPU'da fp32 kurulunca ~13 GB: ağ doğrudan GPU'da fp16 kurulur
            _orig_fp = _P.from_pretrained.__func__

            @classmethod
            def _fp(cls, *a, **k):
                import torch as _t
                dt = _t.get_default_dtype()
                _t.set_default_dtype(_t.float16)
                try:
                    with _t.device("cuda"):
                        return _orig_fp(cls, *a, **k)
                finally:
                    _t.set_default_dtype(dt)
            _P.from_pretrained = _fp
            _P._f3d_lowram = True
        return _P
    builds = []
    if want_texture:
        # Doku eklentileri (CUDA): önceki bir işin derlediği tekerlek dosyaları "fotoform-onbellek" veri setinde varsa
        # ve bu makineye uyuyorsa (aynı torch, Python, Hunyuan3D kodu, GPU mimarisi) saniyeler içinde kurulur.
        # Yoksa derlenir (~3 dk; gereksinim kurulumu ve şekil üretimiyle paralel) ve tekerlekler çıktıya yazılır:
        # uygulama onları önbellek veri setine koyar, sonraki işler derlemez.
        wkey = _wheel_key()
        cache = _wheel_cache(wkey)
        for d, pkg in (("custom_rasterizer", "custom_rasterizer"), ("differentiable_renderer", "mesh_processor")):
            lg = f"/kaggle/working/build_{d}.log"
            src = f"/kaggle/working/Hunyuan3D-2/hy3dgen/texgen/{d}"
            legacy = f"cd {src} && MAX_JOBS={1 if LOW_RAM else 4} nice -n 19 python setup.py install >> {lg} 2>&1"
            if cache:
                cmd = (f"(python -m pip install -q --no-deps --force-reinstall {cache}/{pkg}-*.whl > {lg} 2>&1) || ({legacy})")
            else:
                arch = ";".join(wkey.get("cc") or []) if wkey else ""
                env = f"TORCH_CUDA_ARCH_LIST='{arch}' " if arch else ""
                cmd = (f"(cd {src} && {env}MAX_JOBS={1 if LOW_RAM else 4} nice -n 19 python -m pip wheel -q --no-build-isolation "
                       f"--no-deps -w {WHEELS} . > {lg} 2>&1 && python -m pip install -q --no-deps --force-reinstall "
                       f"{WHEELS}/{pkg}-*.whl >> {lg} 2>&1) || ({legacy})")
            builds.append((d, subprocess.Popen(cmd, shell=True)))
        log("doku eklentileri " + ("önbellekten kuruluyor" if cache else "arka planda derleniyor"))
        if not cache and wkey:
            def _save_wheel_meta():
                import shutil
                if all(proc.wait() == 0 for _, proc in builds) and \
                        len(glob.glob(f"{WHEELS}/custom_rasterizer-*.whl")) == 1 and len(glob.glob(f"{WHEELS}/mesh_processor-*.whl")) == 1:
                    for f in glob.glob(f"{WHEELS}/*.whl"):            # /tmp ile /kaggle/working ayrı disk: kopyala
                        shutil.copyfile(f, os.path.join(WORK, "f3dwhl_" + os.path.basename(f)))
                    with open(os.path.join(WORK, "f3dwhl_meta.json"), "w", encoding="utf-8") as fh:
                        json.dump(wkey, fh)
                    RESULT["wheels_built"] = True
                    log("doku eklentisi tekerlekleri çıktıya yazıldı (sonraki işler derlemeyecek)")
            background("tekerlek kaydet", _save_wheel_meta)
    import torch
    log(f"torch {torch.__version__} cuda={torch.cuda.is_available()} gpu={torch.cuda.get_device_name(0) if torch.cuda.is_available() else '-'}")
    # Ağırlık indirmesi paket kurulumlarından SONRA başlar: aynı anda olunca PyPI indirmeleri HF indirmesiyle
    # bant için yarışıp çok yavaşlıyordu (ölçüm 15 Ekim). Arka plan modelini alt süreç kendisi indirir.
    background("ağırlık indirme", download_all)
    # diffusers içe aktarılırken torch._dynamo (sympy, triton…) yüklenir. Doku işçisi aynı anda aynı şeyi yükleyince
    # yarışmadan ~100 sn sürüp şekil adımını bekletiyordu; boş makinede ~16 sn. Bu yüzden işçi başlamadan önce,
    # pip kurulumları BİTTİKTEN sonra (önce yapılınca numpy sürümü karışıyordu) burada yüklenir.
    t = time.time()
    try:
        import torchvision, torch._dynamo, diffusers  # noqa: F401
        log(f"torch/diffusers içe aktarıldı ({time.time()-t:.0f} sn)")
    except Exception as e:  # noqa: BLE001
        log(f"torch/diffusers önceden içe aktarılamadı: {type(e).__name__}: {str(e)[:160]}")
    tex_worker = None
    queued = {}                                   # kuyruk anahtarı -> birim kimliği
    n_gpu = torch.cuda.device_count() if torch.cuda.is_available() else 0
    RESULT["gpus"] = n_gpu
    if want_texture and n_gpu >= 2 and os.environ.get("F3D_SINGLE_GPU") != "1":
        try:
            worker_py = "/tmp/f3d_tex_worker.py"
            with open(worker_py, "w", encoding="utf-8") as f:
                f.write(TEX_WORKER_SRC)
            env = dict(os.environ, CUDA_VISIBLE_DEVICES="1", PYTHONUNBUFFERED="1")
            tex_worker = subprocess.Popen([sys.executable, worker_py, TEXQ, ",".join(PAINT_SUBS), PD_PATCH], env=env,
                                          stdout=open(os.path.join(WORK, "tex_worker.log"), "w"), stderr=subprocess.STDOUT)

            def _builds_marker():
                t = time.time()
                ok = all(proc.wait() == 0 for _, proc in builds)
                open(os.path.join(TEXQ, "builds_ok" if ok else "builds_fail"), "w").close()
                log(f"doku eklentileri derlendi: {'tamam' if ok else 'BAŞARISIZ'} ({time.time()-t:.0f} sn)")
            threading.Thread(target=_builds_marker, name="derleme-izle", daemon=True).start()
            log(f"{n_gpu} GPU: doku işçisi 2. GPU'da başladı (şekil GPU0'da, doku GPU1'de paralel)")
        except Exception as e:  # noqa: BLE001
            tex_worker = None
            log(f"doku işçisi başlatılamadı, tek GPU ile devam: {type(e).__name__}: {e}")
    READY["reqs"] = threading.Event()

    def _texture_reqs():
        try:
            sh("nice -n 19 pip install -q xatlas pygltflib 2>&1 | tail -2")
        finally:
            READY["reqs"].set()
            open(os.path.join(TEXQ, "reqs_ok"), "w").close()
    background("doku paketleri (xatlas)", _texture_reqs)

    SHAPE_HOLD = {}

    def _flash(p):
        """FlashVDM'yi açar; olmazsa (eski kod, ağırlık yok) eski yolla devam eder."""
        if not FLASH_VAE or not hasattr(p, "enable_flashvdm"):
            return p
        try:
            t = time.time()
            p.enable_flashvdm(mc_algo="mc")
            log(f"FlashVDM açık ({time.time()-t:.0f} sn)")
        except Exception as e:  # noqa: BLE001
            log(f"FlashVDM açılamadı, normal çözümleme: {type(e).__name__}: {str(e)[:160]}")
        return p

    def _preload_shape():
        # İçe aktarma (~40 sn) + yükleme (~65 sn) arka plan ayırma sürerken yapılır; bellek azsa ana akış yükler
        try:
            t_imp = time.time()
            me = threading.get_ident()
            done_imp = threading.Event()

            def _where():                       # tanı: içe aktarma uzun sürerse o an hangi dosyada olduğu
                while not done_imp.wait(20):
                    for tid, f in sys._current_frames().items():
                        files = []
                        while f is not None and len(files) < 60:
                            files.append(f.f_code.co_filename)
                            f = f.f_back
                        if not any("importlib._bootstrap" in x or "<frozen importlib" in x for x in files):
                            continue                       # yalnız şu an içe aktarma yapan iş parçacığı
                        files = [x.split("-packages/")[-1] for x in files if "importlib" not in x]
                        log(f"  içe aktarma sürüyor ({time.time()-t_imp:.0f} sn, iş parçacığı {tid}): "
                            f"{files[:2] + ['…'] + files[-6:]}")
            threading.Thread(target=_where, daemon=True).start()
            try:
                _P = shape_pipeline_cls()
            finally:
                done_imp.set()
            log(f"şekil kodu içe aktarıldı ({time.time()-t_imp:.0f} sn)")
            import psutil
            free_gb = psutil.virtual_memory().available / 1e9
            if free_gb < 12:
                log(f"boş RAM az ({free_gb:.1f} GB): şekil modeli arka plan ayırmadan sonra yüklenecek")
                return
            t = time.time()
            READY["shape"].wait(timeout=1800)
            w = time.time() - t
            SHAPE_HOLD["pipe"] = _flash(_P.from_pretrained(SHAPE[0], subfolder=SHAPE[1]))
            log(f"şekil modeli önceden yüklendi ({time.time()-t-w:.0f} sn; ağırlık bekleme {w:.0f} sn, boş RAM {free_gb:.1f} GB)")
        except Exception as e:  # noqa: BLE001
            SHAPE_HOLD["error"] = f"{type(e).__name__}: {str(e)[:200]}"
            log(f"şekil modeli önceden yüklenemedi, ana akış yükleyecek: {SHAPE_HOLD['error']}")
    shape_thread = threading.Thread(target=_preload_shape, name="şekil-yükle", daemon=True)
    shape_thread.start()

    # 3) Şekil üretimi
    RESULT["stage"] = "shape"
    mark(0.35, "shape")
    from PIL import Image
    from hy3dgen.shapegen import FaceReducer, FloaterRemover, DegenerateFaceRemover
    Hunyuan3DDiTFlowMatchingPipeline = shape_pipeline_cls()

    def load_shape():
        t = time.time()
        READY["shape"].wait(timeout=1800)
        w = time.time() - t
        p = _flash(Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(SHAPE[0], subfolder=SHAPE[1]))
        log(f"şekil modeli yüklendi ({time.time()-t-w:.0f} sn; ağırlık bekleme {w:.0f} sn)")
        return p

    pipe = None
    if rembg_proc is not None:
        t = time.time()
        try:
            rc = rembg_proc.wait(timeout=900 + 120 * len(rembg_targets))
        except subprocess.TimeoutExpired:
            rembg_proc.kill()
            rembg_proc.wait()
            rc = "zaman aşımı"
            log("arka plan ayırma zaman aşımı; kalan fotoğraflar bu süreçte yedek modelle ayrılacak")
        info = {}
        try:
            info = json.load(open(os.path.join(RGBA_DIR, "info.json"), encoding="utf-8"))
        except Exception:  # noqa: BLE001
            pass
        RESULT["background_model"] = info.get("model")
        log(f"arka plan ayırma bitti: rc={rc} model={info.get('model')} sağlayıcı={info.get('providers')} "
            f"süre={info.get('seconds')} sn (indirme {info.get('download_s')} sn, yükleme {info.get('load_s')} sn, foto başına {info.get('per_photo_s')}) "
            f"(bekleme {time.time()-t:.0f} sn)")
        if info.get("providers") and "CUDAExecutionProvider" not in info["providers"]:
            tail = open(os.path.join(WORK, "rembg.log"), encoding="utf-8", errors="replace").read()
            hints = [l for l in tail.splitlines() if any(k in l for k in ("CUDA", "cudnn", "cuDNN", "libcu", "Error"))]
            log(f"onnxruntime GPU kullanılamadı: ort={info.get('ort')} mevcut={info.get('available')} hatalar={info.get('errors')} "
                f"ipuçları={hints[:4]}")
        elif info.get("errors"):
            log(f"arka plan ayırma uyarıları: {info.get('errors')[:3]}")

    def rembg(im):
        # Yedek: alt süreç sonuç üretemediyse aynı süreçte küçük bir modelle (CPU) ayır
        from rembg import new_session, remove
        sess = new_session("isnet-general-use")
        out = remove(im, session=sess, bgcolor=[255, 255, 255, 0])
        del sess
        return out

    def load_rgba(path):
        done = os.path.join(RGBA_DIR, os.path.basename(path) + ".png")
        if os.path.exists(done):
            try:
                return Image.open(done).convert("RGBA")
            except Exception as e:  # noqa: BLE001
                log(f"ara görüntü okunamadı ({os.path.basename(path)}): {e}; yedek ayırma")
        im = Image.open(path).convert("RGBA")
        if im.getextrema()[3][0] < 255:
            return im
        log(f"arka plan alt süreç çıktısı yok, yedek ayırma: {os.path.basename(path)}")
        return rembg(im.convert("RGB"))

    # Birimler: tek iş (bir model) ya da toplu iş (params["items"]: her fotoğraf ayrı model). Toplu işte kurulum,
    # indirmeler, şekil ve doku modellerinin yüklenmesi BİR KEZ yapılır; Kaggle süresi (kota) böylece azalır.
    items = params.get("items") or []
    if items:
        by_name = {os.path.basename(p): p for p in photos}
        units = [{"id": str(it["id"]), "photos": [by_name[it["photo"]]], "seed": it.get("seed")}
                 for it in items if it.get("photo") in by_name]
        multi = False
        RESULT["items"] = {u["id"]: {"ok": False} for u in units}
        log(f"toplu iş: {len(units)} model")
    else:
        units = [{"id": None, "photos": photos}]

    def out_name(uid, textured=False):
        base = "out" if uid is None else f"out_{uid}"
        return base + ("_textured.glb" if textured else ".glb")

    def unit_result(uid):
        return RESULT if uid is None else RESULT["items"][uid]

    shape_thread.join(timeout=1800)
    pipe = SHAPE_HOLD.get("pipe")
    if pipe is None:
        pipe = load_shape()
    mark(0.45, "shape")
    done_units = []                      # (uid, mesh, img)
    for k, u in enumerate(units):
        tag = u["id"] or "tek"
        try:
            t = time.time()
            if multi:
                views = {}
                for p in u["photos"]:
                    a = angles.get(os.path.basename(p), "")
                    key = {"front": "front", "rear": "back", "left": "left", "right": "right"}.get(a)
                    if key and key not in views:
                        views[key] = load_rgba(p)
                if "front" not in views:
                    views["front"] = load_rgba(u["photos"][0])
                img, inp, nsteps = views["front"], views, max(5, min(steps, 8))
                log(f"çoklu görünüm: {sorted(views)}")
            else:
                img = load_rgba(u["photos"][0])
                inp, nsteps = img, steps
            if k == 0:
                img.save(os.path.join(WORK, "input_rgba.png"))
            extra = {}
            if u.get("seed") is not None:            # aynı fotoğraftan farklı adaylar: birim başına tohum
                extra["generator"] = torch.Generator().manual_seed(int(u["seed"]))
            mesh = pipe(image=inp, num_inference_steps=nsteps, octree_resolution=octree, num_chunks=20000, **extra)[0]
            log(f"[{tag}] şekil çıkarımı ({time.time()-t:.0f} sn), ham yüz={len(mesh.faces)}")
            t = time.time()
            for fn in (FloaterRemover(), DegenerateFaceRemover(), FaceReducer()):
                try:
                    if isinstance(fn, FaceReducer):
                        try:
                            mesh = fn(mesh, max_facenum=max_faces)
                        except TypeError:          # eski hy3dgen: parametresiz
                            mesh = fn(mesh)
                    else:
                        mesh = fn(mesh)
                except Exception as e:  # noqa: BLE001
                    log(f"[{tag}] temizlik atlandı: {e}")
            mesh.export(os.path.join(WORK, out_name(u["id"])))
            unit_result(u["id"]).update({"ok": True, "faces": int(len(mesh.faces)), "shape_glb": out_name(u["id"])})
            done_units.append((u["id"], mesh, img))
            log(f"[{tag}] şekil tamam: {len(mesh.faces)} üçgen (temizlik {time.time()-t:.0f} sn)")
            if tex_worker is not None and tex_worker.poll() is None:
                try:
                    key = f"{k:04d}"
                    mp, ip = os.path.join(TEXQ, key + ".ply"), os.path.join(TEXQ, key + ".png")
                    mesh.export(mp)
                    img.save(ip)
                    spec = {"key": key, "uid": u["id"], "mesh": mp, "image": ip, "out": os.path.join(WORK, out_name(u["id"], True))}
                    with open(os.path.join(TEXQ, key + ".job.tmp"), "w", encoding="utf-8") as f:
                        json.dump(spec, f)
                    os.replace(os.path.join(TEXQ, key + ".job.tmp"), os.path.join(TEXQ, key + ".job"))
                    queued[key] = u["id"]
                except Exception as e:  # noqa: BLE001
                    log(f"[{tag}] doku kuyruğuna eklenemedi (ana süreçte boyanacak): {e}")
        except Exception as e:  # noqa: BLE001
            if u["id"] is None:
                raise
            RESULT["items"][u["id"]]["error"] = f"{type(e).__name__}: {str(e)[:300]}"
            log(f"[{tag}] şekil başarısız: {type(e).__name__}: {str(e)[:200]}")
        mark(0.45 + 0.2 * (k + 1) / len(units), "shape")
    if not done_units:
        raise RuntimeError("hiçbir şekil üretilemedi")
    RESULT["ok"] = True
    RESULT["seconds_shape"] = round(time.time() - T0)
    mark(0.66, "texture" if want_texture else "finish")
    SHAPE_HOLD.clear()
    del pipe
    import gc
    gc.collect()
    torch.cuda.empty_cache()

    def mem(tag):
        try:
            import psutil
            vm = psutil.virtual_memory()
            log(f"bellek ({tag}): GPU ayrılmış {torch.cuda.memory_allocated()/1e9:.1f} GB / ayrılan {torch.cuda.memory_reserved()/1e9:.1f} GB; "
                f"RAM kullanılan {vm.used/1e9:.1f} / {vm.total/1e9:.1f} GB")
        except Exception as e:  # noqa: BLE001
            log(f"bellek ölçülemedi: {e}")
    mem("şekil sonrası")

    # 4) Doku (isteğe bağlı; başarısız olursa şekil korunur)
    def texture_in_process(todo):
        """Ana süreçte (GPU0) boyama: tek GPU varsa ya da 2. GPU işçisi bazı modelleri boyayamadıysa."""
        t = time.time()
        READY["paint"].wait(timeout=1800)
        READY["reqs"].wait(timeout=1800)
        for d, proc in builds:
            rc = proc.wait()
            if rc != 0:
                log(f"{d} derlemesi başarısız (rc={rc}): " + open(f"/kaggle/working/build_{d}.log", encoding="utf-8", errors="replace").read()[-1500:])
                raise RuntimeError(f"{d} derlenemedi")
        log(f"doku eklentileri hazır (bekleme {time.time()-t:.0f} sn)")
        import importlib, site
        importlib.invalidate_caches()
        for sp in site.getsitepackages():
            for egg in glob.glob(os.path.join(sp, "*.egg")):
                if egg not in sys.path:
                    sys.path.append(egg)          # setup.py install ile kurulan paketler bu süreçte görünsün
        t = time.time()
        from hy3dgen.texgen import Hunyuan3DPaintPipeline
        paint = None
        for sub in PAINT_SUBS:
            try:
                paint = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2", subfolder=sub)
                log(f"doku modeli: {sub} ({time.time()-t:.0f} sn)")
                break
            except Exception as e:  # noqa: BLE001
                log(f"doku modeli yüklenemedi ({sub}): {type(e).__name__}: {str(e)[:200]}")
                log(traceback.format_exc()[-1500:])
        if paint is None:
            raise RuntimeError("doku modeli yüklenemedi")
        mem("doku modeli yüklendi")
        mark(0.80, "texture")
        for k, (uid, mesh, img) in enumerate(todo):
            tag = uid or "tek"
            try:
                t = time.time()
                tex_mesh = paint(mesh, image=img)
                tex_mesh.export(os.path.join(WORK, out_name(uid, True)))
                unit_result(uid)["textured_glb"] = out_name(uid, True)
                log(f"[{tag}] doku üretimi ({time.time()-t:.0f} sn)")
            except Exception as e:  # noqa: BLE001
                log(f"[{tag}] doku başarısız (şekil korunuyor): {type(e).__name__}: {str(e)[:300]}")
                log(traceback.format_exc()[-1500:])
                try:
                    os.remove(os.path.join(WORK, out_name(uid, True)))      # yarım dosya varsa
                except OSError:
                    pass
            mark(0.80 + 0.13 * (k + 1) / len(todo), "texture")

    if want_texture:
        RESULT["stage"] = "texture"
        textured = set()
        if tex_worker is not None:
            open(os.path.join(TEXQ, "END"), "w").close()
            seen = set()

            def collect():
                for key, uid in queued.items():
                    dp = os.path.join(TEXQ, key + ".done")
                    if key in seen or not os.path.exists(dp):
                        continue
                    seen.add(key)
                    try:
                        r = json.load(open(dp, encoding="utf-8"))
                    except Exception:  # noqa: BLE001
                        r = {"ok": False, "error": "sonuç dosyası okunamadı"}
                    tag = uid or "tek"
                    if r.get("ok") and os.path.exists(os.path.join(WORK, out_name(uid, True))):
                        unit_result(uid)["textured_glb"] = out_name(uid, True)
                        textured.add(uid)
                        log(f"[{tag}] doku üretimi 2. GPU'da ({r.get('seconds')} sn)")
                    else:
                        log(f"[{tag}] 2. GPU'da doku başarısız: {r.get('error')}")
                    mark(0.66 + 0.27 * len(seen) / max(1, len(queued)), "texture")
            t = time.time()
            limit = 1800 + 300 * len(queued)
            while len(seen) < len(queued) and tex_worker.poll() is None:
                collect()
                if time.time() - t > limit:
                    log("doku işçisi zaman aşımı; durduruluyor")
                    tex_worker.kill()
                    break
                time.sleep(2)
            try:
                tex_worker.wait(timeout=120)
            except Exception:  # noqa: BLE001
                tex_worker.kill()
            collect()                                  # işçi çıkmadan hemen önce yazılan sonuçlar
            try:
                ws = json.load(open(os.path.join(TEXQ, "worker_status.json"), encoding="utf-8"))
            except Exception:  # noqa: BLE001
                ws = {}
            RESULT["texture_worker"] = {"state": ws.get("state"), "load_s": ws.get("load_s"), "gpu": ws.get("gpu"),
                                        "rc": tex_worker.returncode, "done": len(textured), "queued": len(queued)}
            log(f"doku işçisi bitti: durum={ws.get('state')} rc={tex_worker.returncode} yükleme={ws.get('load_s')} sn "
                f"boyanan={len(textured)}/{len(queued)} (bekleme {time.time()-t:.0f} sn)")
            if len(textured) < len(queued):
                try:
                    tail = open(os.path.join(WORK, "tex_worker.log"), encoding="utf-8", errors="replace").read()[-1500:]
                    log("doku işçisi günlüğü (son): " + tail)
                except Exception:  # noqa: BLE001
                    pass
        todo = [(uid, mesh, img) for uid, mesh, img in done_units if uid not in textured]
        for uid, _m, _i in todo:                       # işçiden kalmış yarım dosyalar boyamadan önce temizlensin
            try:
                os.remove(os.path.join(WORK, out_name(uid, True)))
            except OSError:
                pass
        if todo:
            try:
                if tex_worker is not None:
                    log(f"{len(todo)} model ana süreçte (GPU0) boyanacak")
                texture_in_process(todo)
            except Exception as e:  # noqa: BLE001
                log(f"doku başarısız (şekil korunuyor): {type(e).__name__}: {str(e)[:300]}")
                log(traceback.format_exc()[-2000:])
        log("doku tamam")
        mark(0.93, "finish")
    RESULT["stage"] = "done"
    RESULT["seconds_total"] = round(time.time() - T0)
    log("bitti")
    mark(0.95, "finish")
except Exception as e:  # noqa: BLE001
    RESULT["ok"] = False
    RESULT["error"] = f"{type(e).__name__}: {str(e)[:500]}"
    RESULT["traceback"] = traceback.format_exc()[-3000:]
    log("HATA: " + RESULT["error"])
finally:
    try:
        for _name in ("tex_worker", "rembg_proc"):
            _w = globals().get(_name)
            if _w is not None and _w.poll() is None:
                _w.kill()
    except Exception:  # noqa: BLE001
        pass
    # Kod klonları çıktı klasöründe kalmasın: binlerce dosya Kaggle çıktı listesini sayfalara böler, indirme
    # yavaşlar ve dokulu sonuç zaman zaman alınamıyordu (2.1 klonuyla görüldü).
    if SITE:
        try:
            _site_teslim()
        except Exception as e:  # noqa: BLE001
            log(f"site teslimi yapılamadı: {e}")
    import shutil as _sh
    for _repo in ("Hunyuan3D-2", "Hunyuan3D-2.1", "site_girdi"):
        _sh.rmtree(os.path.join(WORK, _repo), ignore_errors=True)
    with _LOCK:
        with open(os.path.join(WORK, "result.json"), "w", encoding="utf-8") as f:
            json.dump(RESULT, f, ensure_ascii=False, indent=1)
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(0 if RESULT.get("ok") else 1)
