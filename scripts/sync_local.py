#!/usr/bin/env python3
"""Competición LOCAL de Torrejón de Ardoz (fútbol sala): jornadas, campos, resultados y clasificación.

Fuente: https://deportes.ayto-torrejon.es/campeonatos-locales  (PDF del Ayuntamiento, se renuevan cada semana)
Salida:
  datos-local/<id>.json        una por categoría (lo leen Categorias/Locales/*.html)
  datos-local/index.json       resumen de todas las categorías (lo lee local.html)
  datos-local/raw/<id>-*.txt   texto en bruto de cada PDF, para depurar si algo no se lee bien

Solo usa la librería estándar y `pdftotext` (poppler-utils). Uso:  python3 scripts/sync_local.py [id-de-categoria]
"""
import time, html, json, os, re, subprocess, sys, tempfile, unicodedata
from datetime import datetime, timezone
from urllib.parse import unquote, urljoin, quote
from urllib.request import Request, urlopen

PAGINA = "https://deportes.ayto-torrejon.es/campeonatos-locales"
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SALIDA = os.path.join(RAIZ, "datos-local")

# id, nombre, palabra que lleva el PDF en su nombre (sin acentos, en mayúsculas)
CATEGORIAS = [
    ("cadete", "Cadete", ["CADETE"]),
    ("infantil", "Infantil", ["INFANTI"]),
    ("alevin", "Alevín", ["ALEVIN"]),
    ("benjamin", "Benjamín", ["BENJAMIN"]),
    ("prebenjamin", "Prebenjamín", ["PREBENJAMIN"]),
]
# Cosas que NO son fútbol sala (la misma página mezcla fútbol 7, baloncesto y voleibol)
EXCLUIR = ["F7", "DIV", "G.A", "G.B", "VOLEY", "LOCAL", "BASKET", "CLASIFICACION"]


def fold(s):
    """Mayúsculas sin acentos ni comillas, para comparar nombres."""
    s = "".join(unicodedata.normalize("NFD", c)[0] for c in s)
    s = re.sub(r"[\"'“”´`]", "", s.upper())
    return re.sub(r"\s+", " ", s).strip()


def bonito(s):
    """TORREJON JUNCAL "B" -> Torrejon Juncal "B"  (Title Case, con las partículas y siglas en su sitio)."""
    t = re.sub(r"\s+", " ", s).strip().title()
    t = re.sub(r"\b(Fc|Cf|Cd|Ud|Fs|Cb)\b", lambda m: m.group(1).upper(), t)
    t = re.sub(r"(?<=\s)(De|Del|La|El|Y)\b(?!$)", lambda m: m.group(1).lower(), t)
    return t.replace("\"a\"", "\"A\"")


def descargar(url):
    if os.path.isfile(url):
        return open(url, "rb").read()
    req = Request(quote(url, safe=":/%?=&+"), headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
                                                      "Cache-Control": "no-cache", "Pragma": "no-cache", "Accept-Language": "es-ES,es;q=0.9"})
    with urlopen(req, timeout=60) as r:
        return r.read()


def pdf_a_texto(datos):
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
        f.write(datos)
        ruta = f.name
    try:
        return subprocess.run(["pdftotext", "-layout", ruta, "-"], capture_output=True, text=True, check=True).stdout
    finally:
        os.unlink(ruta)


def diagnostico(cid, i, datos):
    """Solo con DIAG=1: guarda el PDF y varias lecturas para ver dónde están los nombres y marcadores."""
    d = os.path.join(SALIDA, "raw", "pdf"); os.makedirs(d, exist_ok=True)
    ruta = os.path.join(d, f"{cid}-jornada{i or ''}.pdf")
    open(ruta, "wb").write(datos)
    info = []
    for cmd in (["pdffonts", ruta], ["pdfimages", "-list", ruta], ["pdftotext", "-raw", ruta, "-"], ["pdftotext", "-bbox-layout", "-f", "1", "-l", "1", ruta, "-"]):
        r = subprocess.run(cmd, capture_output=True, text=True)
        info.append("### " + " ".join(cmd[:2]) + "\n" + (r.stdout[:6000] or r.stderr[:500]))
    r = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr_jornada.py"), ruta], capture_output=True, text=True)
    open(os.path.join(SALIDA, "raw", f"diag-{cid}-jornada{i or ''}-imgs.txt"), "w", encoding="utf-8").write(r.stdout + r.stderr[-2000:])
    png = os.path.join(d, f"{cid}-jornada{i or ''}")
    subprocess.run(["pdftoppm", "-r", "200", "-png", "-singlefile", ruta, png])
    r = subprocess.run(["tesseract", png + ".png", "-", "--psm", "6", "-l", "spa"], capture_output=True, text=True)
    info.append("### tesseract psm6\n" + (r.stdout or r.stderr[:500]))
    open(os.path.join(SALIDA, "raw", f"diag-{cid}-jornada{i or ''}.txt"), "w", encoding="utf-8").write("\n".join(info))


def descubrir_enlaces():
    # Con parámetro cambiante y sin caché: la web del Ayuntamiento puede servir a GitHub una copia antigua de la página.
    # Si la web falla (503, bloqueo...), se reintenta y, como último recurso, se reutilizan los enlaces de la última ejecución.
    pagina = None
    for intento in range(3):
        for url in (PAGINA + "?nocache=" + str(int(time.time())), PAGINA):
            try:
                pagina = descargar(url).decode("utf-8", "replace")
                break
            except Exception as e:
                print(f"Aviso: no se pudo leer {url}: {e}")
        if pagina:
            break
        time.sleep(5 * (intento + 1))
    enlaces = []
    if pagina:
        for h in re.findall(r"""href\s*=\s*["']([^"']+?\.pdf)["']""", pagina, flags=re.I):
            enlaces.append(urljoin(PAGINA, html.unescape(h)))
        if not enlaces:
            raise SystemExit("No encuentro ningún PDF en la página de Campeonatos Locales: ¿ha cambiado su estructura?")
    else:
        ruta = os.path.join(SALIDA, "raw", "enlaces.txt")
        if not os.path.isfile(ruta):
            raise SystemExit("La web del Ayuntamiento no responde y no hay enlaces guardados de otra ejecución")
        print("Web caída: uso los enlaces de la última ejecución")
        enlaces = [l.strip() for l in open(ruta, encoding="utf-8") if l.strip()]
    enlaces = [e for e in dict.fromkeys(enlaces) if e.startswith("http")]
    return enlaces + pdfs_manuales()


def pdfs_manuales():
    """PDF que llegan por WhatsApp (el Ayuntamiento tarda en subirlos): se dejan en la carpeta pdf-local/ y se leen como los de la web, después de ellos y por orden de día."""
    d = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pdf-local")
    if not os.path.isdir(d):
        return []
    fs = [os.path.join(d, f) for f in os.listdir(d) if f.lower().endswith(".pdf")]
    def dia(f):
        m = re.search(r"(\d{1,2})\s*(?:DE\s+)?(?:Y\s*\d+\s*)?(?:DE\s+)?[A-ZÁÉÍÓÚ]{5,}", fold(os.path.basename(f)))
        return (int(m.group(1)) if m else 0, os.path.basename(f))
    fs.sort(key=dia)
    print(f"{len(fs)} PDF manuales en pdf-local/")
    return fs


def sondear(enlaces):
    """La web a veces tarda en enlazar los PDF nuevos (o los sirve en caché): se prueban los nombres habituales de los de horarios de los próximos y últimos fines de semana."""
    from concurrent.futures import ThreadPoolExecutor
    from datetime import date, timedelta
    base = next((e.rsplit("/", 1)[0] + "/" for e in enlaces if "HORARIOS" in e.upper() and "user355" in e), None)
    if not base:
        return []
    hoy = date.today()
    meses = ["", "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"]
    cand = []
    for k in range(-3, 12):
        d = hoy + timedelta(days=k)
        if d.weekday() not in (5, 6):      # solo sábados y domingos
            continue
        m = meses[d.month]
        for cat in ("CADETE", "INFANTIL", "ALEVIN", "BENJAMIN", "PREBENJAMIN"):
            for f in (f"{d.day} DE {m}", f"{d.day} {m}", f" {d.day} {m}", f" {d.day} DE {m}", f"{d.day} Y {d.day + 1} {m}", f"{d.day} Y {d.day + 1} DE {m}"):
                cand.append(f"{base}{quote('HORARIOS ' + cat + ' ' + f + '.pdf')}")
    def ok(u):
        try:
            req = Request(u, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0", "Cache-Control": "no-cache"}, method="HEAD")
            with urlopen(req, timeout=20) as r:
                return u if r.status == 200 and "pdf" in (r.headers.get("Content-Type") or "").lower() else None
        except Exception:
            return None
    with ThreadPoolExecutor(8) as ex:
        res = [u for u in ex.map(ok, cand) if u]
    res.sort(key=lambda u: unquote(u))
    print(f"Sondeo de nombres: {len(cand)} probados, {len(res)} encontrados")
    for u in res:
        print("   + sondeo:", unquote(u.rsplit("/", 1)[-1]))
    return res


def elegir(enlaces, palabras):
    """Devuelve (calendarios, jornadas) de fútbol sala para una categoría."""
    cal, jor = [], []
    for u in enlaces:
        n = fold(unquote(u.rsplit("/", 1)[-1]))
        manual = os.path.isfile(u)
        if manual and n.startswith("CLASIFICACION") and all(p in n for p in palabras):
            jor.append(u)      # PDF «Clasificación final» de WhatsApp: trae la jornada con marcadores y la clasificación
            continue
        if any(x in n for x in EXCLUIR):
            continue
        if not all(p in n for p in palabras):
            continue
        if palabras == ["BENJAMIN"] and "PRE" in n:
            continue
        if n.startswith("CALENDARIO"):
            cal.append(u)
        elif n.startswith("HORARIO"):
            jor.append(u)
    return cal, jor


# ---------------------------------------------------------------- calendario
RE_PARTIDO = re.compile(r"^\s*\d+\s+(.*?)\s+(\d{1,2})-(\d{2})-(\d{2})\s+([SD])(?:\s+(\d{1,2}:\d{2}))?\s*$")
RE_JORNADA = re.compile(r"Jornada\s*N[ºo°.]*\s*(\d+)", re.I)


def parse_calendario(texto):
    lineas = texto.splitlines()
    avisos, bloques, buffer = [], [], []
    primera_p = next((i for i, l in enumerate(lineas) if RE_PARTIDO.match(l)), None)
    primera_j = next((i for i, l in enumerate(lineas) if RE_JORNADA.search(l)), None)
    cabecera_despues = primera_p is not None and (primera_j is None or primera_p < primera_j)   # «Jornada Nº X» cierra cada bloque
    n_sig = 1
    for l in lineas:
        mj = RE_JORNADA.search(l)
        if mj and not RE_PARTIDO.match(l):
            if cabecera_despues:
                bloques.append((int(mj.group(1)), buffer)); buffer = []
            else:
                if buffer: bloques.append((n_sig, buffer))
                buffer, n_sig = [], int(mj.group(1))
            continue
        m = RE_PARTIDO.match(l)
        if m:
            buffer.append(m)
        elif l.strip() and re.search(r"\d{1,2}-\d{2}-\d{2}", l):
            avisos.append("Línea de calendario sin entender: " + l.strip()[:120])
    if buffer:
        bloques.append((n_sig if not cabecera_despues else (bloques[-1][0] + 1 if bloques else 1), buffer))

    jornadas = []
    for n, ms in bloques:
        partidos, descansa = [], None
        for m in ms:
            cuerpo, dd, mm, aa, dia, hora = m.groups()
            partes = [p for p in re.split(r"\s{2,}", cuerpo.strip()) if p]
            fecha = f"20{aa}-{mm}-{int(dd):02d}"
            if any(fold(p) == "DESCANSA" for p in partes):
                otro = next((p for p in partes if fold(p) != "DESCANSA"), "")
                if not otro:   # «DESCANSA EQUIPO» separado por un solo espacio
                    otro = re.sub(r"^\s*DESCANSA\s+|\s+DESCANSA\s*$", "", cuerpo.strip(), flags=re.I)
                descansa = bonito(otro)
                continue
            if len(partes) in (2, 3):
                partidos.append({"local": bonito(partes[0]), "visitante": bonito(partes[1]),
                                 "campo": partes[2].strip() if len(partes) == 3 else "",
                                 "fecha": fecha, "dia": dia, "hora": hora or ""})
            else:
                avisos.append(f"Jornada {n}: no sé separar equipos y campo en «{cuerpo.strip()[:100]}» (columnas: {len(partes)})")
        if partidos or descansa:
            jornadas.append({"n": n, "descansa": descansa, "partidos": partidos})
    return jornadas, avisos


# ---------------------------------------------------------------- clasificación
RE_CLAS = re.compile(r"^\s*(\d{1,2})\s+(.+?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(-?\d+)(?:\s+(\d+))?\s*$")


def parse_clasificacion(texto):
    filas = []
    for l in texto.splitlines():
        m = RE_CLAS.match(l)
        if m:
            pos, eq, pj, g, e, p, gf, gc, dg, pts = m.groups()
            if pts is None:     # a veces el PDF coloca los puntos en otra línea: 3 por victoria y 1 por empate
                pts = 3 * int(g) + int(e)
            filas.append({"pos": int(pos), "equipo": bonito(eq.strip()), "pj": int(pj), "g": int(g), "e": int(e), "p": int(p),
                          "gf": int(gf), "gc": int(gc), "dg": int(dg), "pts": int(pts)})
    # Si el PDF repite la tabla, nos quedamos con la primera completa
    vistas, unicas = set(), []
    for f in filas:
        if f["pos"] in vistas:
            break
        vistas.add(f["pos"]); unicas.append(f)
    return unicas


# ---------------------------------------------------------------- resultados
RE_RESULT = re.compile(r"^\s*(?:\d{1,2}[/-]\d{1,2}\s+)?(.+?\S)\s+(\d{1,2})\s*[-–:]\s*(\d{1,2})\s+(\S.*?)\s*$")


def parse_resultados(texto):
    res = []
    for l in texto.splitlines():
        if re.search(r"\d{1,2}:\d{2}", l):      # una hora, no un marcador
            continue
        m = RE_RESULT.match(l)
        if m:
            a, ga, gb, b = m.groups()
            if re.search(r"[A-Za-zÁÉÍÓÚÑ]{2}", a) and re.search(r"[A-Za-zÁÉÍÓÚÑ]{2}", b):
                res.append((fold(a), int(ga), int(gb), fold(b)))
    return res


def aplicar_resultados(jornadas, resultados):
    sueltos = []
    for a, ga, gb, b in resultados:
        puesto = False
        for j in jornadas:
            for p in j["partidos"]:
                if "ga" in p:
                    continue
                la, vb = fold(p["local"]), fold(p["visitante"])
                if (la == a or la.startswith(a) or a.startswith(la)) and (vb == b or vb.startswith(b) or b.startswith(vb)):
                    p["ga"], p["gb"] = ga, gb
                    puesto = True
                    break
            if puesto:
                break
        if not puesto:
            sueltos.append(f"{a} {ga}-{gb} {b}")
    return sueltos


# ---------------------------------------------------------------- nombres de equipos y PDF de jornada
def clave(s):
    return re.sub(r"[^A-Z0-9]", "", fold(s))


def clave_sin_numeros(s):
    return clave(re.sub(r"\b\d+\b", " ", fold(s)))


def buscar_equipo(nombre, equipos):
    """Empareja el nombre leído del PDF (OCR) con el del calendario."""
    k = clave(nombre)
    for f in (clave, clave_sin_numeros):
        c = [e for e in equipos if f(e) == (k if f is clave else clave_sin_numeros(nombre))]
        if len(c) == 1:
            return c[0]
    if len(k) >= 5:     # el PDF a veces corta el nombre («FEOS PERO CON» por «FEOS PERO CON GUSTO»)
        c = [e for e in equipos if clave(e).startswith(k) or k.startswith(clave(e))]
        if len(c) == 1:
            return c[0]
    import difflib
    ks = {clave(e): e for e in equipos}
    m = difflib.get_close_matches(k, list(ks), n=2, cutoff=0.86)
    if m and (len(m) == 1 or difflib.SequenceMatcher(None, k, m[0]).ratio() - difflib.SequenceMatcher(None, k, m[1]).ratio() > 0.04):
        return ks[m[0]]
    return None


def aplicar_jornada_ocr(jornadas, bloque, con_marcador, avisos):
    """Pasa a los partidos del calendario la fecha, campo, hora y (si ya se jugó) el marcador del PDF de jornada."""
    n = bloque.get("n")
    j = next((x for x in jornadas if x["n"] == n), None)
    if not j:
        avisos.append(f"El PDF de jornada habla de la jornada {n}, que no está en el calendario")
        return
    equipos = sorted({p[k] for x in jornadas for p in x["partidos"] for k in ("local", "visitante")} | {x["descansa"] for x in jornadas if x["descansa"]})
    for f in bloque["filas"]:
        if len(f["equipos"]) != 2 or any(fold(e) == "DESCANSA" for e in f["equipos"]):
            continue
        a, b = (buscar_equipo(e, equipos) for e in f["equipos"])
        if not a or not b:
            avisos.append(f"Jornada {n}: no reconozco los equipos «{f['equipos'][0]}» / «{f['equipos'][1]}»")
            continue
        p = next((x for x in j["partidos"] if (x["local"], x["visitante"]) in ((a, b), (b, a))), None)
        if not p:       # el PDF de jornada manda: si el calendario no traía esa fila (p. ej. sin fecha), se añade
            anio = next((x["fecha"][:4] for x in j["partidos"] if x.get("fecha")), str(datetime.now().year))
            p = {"local": a, "visitante": b, "campo": "", "fecha": f"{anio}-01-01", "dia": "", "hora": ""}
            j["partidos"].append(p)
        if f["campo"]: p["campo"] = f["campo"]
        if f["hora"]: p["hora"] = f["hora"]
        if f["fecha"]:
            d, m = f["fecha"].split("/")
            p["fecha"] = f"{p['fecha'][:4]}-{m}-{d}"
            try: p["dia"] = "LMXJVSD"[datetime(int(p["fecha"][:4]), int(m), int(d)).weekday()]
            except ValueError: pass
        if con_marcador and "ga" in f:
            if p["local"] == a: p["ga"], p["gb"] = f["ga"], f["gb"]
            else: p["ga"], p["gb"] = f["gb"], f["ga"]
            if f.get("dudoso"):
                avisos.append(f"Jornada {n}: el marcador {a} {f['ga']}-{f['gb']} {b} se ha leído con dudas")


def aplicar_jornada_texto(jornadas, texto_jornadas):
    """PDF de horarios con texto normal (p. ej. Prebenjamín): sobrescribe campo y hora de esa jornada."""
    for j in texto_jornadas:
        dest = next((x for x in jornadas if x["n"] == j["n"]), None)
        if not dest:
            continue
        for q in j["partidos"]:
            for p in dest["partidos"]:
                if clave_sin_numeros(p["local"]) == clave_sin_numeros(q["local"]) and clave_sin_numeros(p["visitante"]) == clave_sin_numeros(q["visitante"]):
                    for k in ("campo", "hora", "fecha", "dia"):
                        if q.get(k): p[k] = q[k]


def conservar_resultados(jornadas, anterior):
    """El PDF solo trae el último resultado: se conservan los de semanas anteriores guardados en el JSON previo."""
    viejos = {}
    for j in anterior.get("jornadas", []):
        for p in j["partidos"]:
            if "ga" in p:
                viejos[(j["n"], p["local"], p["visitante"])] = (p["ga"], p["gb"], bool(p.get("ini")))
    for j in jornadas:
        for p in j["partidos"]:
            if "ga" not in p and (j["n"], p["local"], p["visitante"]) in viejos:
                p["ga"], p["gb"], ini = viejos[(j["n"], p["local"], p["visitante"])]
                if ini:
                    p["ini"] = True   # resultado cargado a mano desde los PDF de horarios: un entrenador lo puede corregir; el oficial lo sustituye


def completar_nombres(clasif, jornadas, avisos):
    """La clasificación del PDF corta los nombres («Torrejon Juncal» sin A/B). Se recuperan con el calendario y los resultados conocidos."""
    equipos = sorted({p[k] for x in jornadas for p in x["partidos"] for k in ("local", "visitante")} | {x["descansa"] for x in jornadas if x["descansa"]})
    if not equipos:
        return
    reclamados, pendientes = set(), []
    for fila in clasif:
        ex = [e for e in equipos if clave(e) == clave(fila["equipo"]) and e not in reclamados]
        if ex:
            fila["equipo"] = ex[0]; reclamados.add(ex[0])
        else:
            pendientes.append(fila)
    grupos = {}
    for fila in pendientes:
        cands = tuple(e for e in equipos if e not in reclamados and clave(e).startswith(clave(fila["equipo"])))
        grupos.setdefault(cands, []).append(fila)
    # estadísticas ya conocidas por equipo (de los marcadores guardados)
    est = {}
    for x in jornadas:
        for p in x["partidos"]:
            if "ga" not in p: continue
            for e, gf, gc in ((p["local"], p["ga"], p["gb"]), (p["visitante"], p["gb"], p["ga"])):
                s_ = est.setdefault(e, {"pj": 0, "g": 0, "e": 0, "p": 0, "gf": 0, "gc": 0})
                s_["pj"] += 1; s_["gf"] += gf; s_["gc"] += gc
                s_["g" if gf > gc else "p" if gf < gc else "e"] += 1
    def fallos(fila, e):
        s_ = est.get(e, {})
        return sum(1 for k in ("pj", "g", "e", "p", "gf", "gc") if s_.get(k, 0) > fila[k])
    import itertools
    for cands, filas in grupos.items():
        if len(cands) == 1 and len(filas) == 1:
            filas[0]["equipo"] = cands[0]; reclamados.add(cands[0]); continue
        if not cands or len(cands) != len(filas) or len(filas) > 4:
            for f in filas: f["equipo"] = bonito(f["equipo"])
            if len(filas) > 1: avisos.append(f"Clasificación: no puedo distinguir «{filas[0]['equipo']}» ({len(filas)} equipos con el mismo nombre)")
            continue
        puntos = []
        for perm in itertools.permutations(cands):
            puntos.append((sum(fallos(f, e) for f, e in zip(filas, perm)), perm))
        puntos.sort(key=lambda x: x[0])
        if len(puntos) > 1 and puntos[0][0] == puntos[1][0]:
            for f in filas: f["equipo"] = bonito(f["equipo"])
            avisos.append(f"Clasificación: no puedo distinguir entre {', '.join(cands)} con los resultados conocidos")
        else:
            for f, e in zip(filas, puntos[0][1]): f["equipo"] = e


# ---------------------------------------------------------------- principal
def sin_fecha(o):
    if isinstance(o, dict):
        return {k: sin_fecha(v) for k, v in o.items() if k != "actualizado"}
    if isinstance(o, list):
        return [sin_fecha(x) for x in o]
    return o


def guardar(ruta, obj):
    """Escribe el JSON solo si los datos han cambiado (así no hay un commit nuevo cada vez que se revisa)."""
    try:
        if sin_fecha(json.load(open(ruta, encoding="utf-8"))) == sin_fecha(obj):
            return False
    except (OSError, ValueError):
        pass
    json.dump(obj, open(ruta, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return True


def aplicar_correcciones(cid, k, o):
    """datos-local/correcciones.json: resultados definitivos que el Ayuntamiento corrigió por su cuenta (p. ej. 3-0 por incomparecencia) pero que los PDF
    antiguos siguen mostrando con el marcador de campo. Se aplican siempre al final, sobre la fase k (1 = primera)."""
    try:
        cor = json.load(open(os.path.join(SALIDA, "correcciones.json"), encoding="utf-8"))
    except (OSError, ValueError):
        return
    for c in cor:
        if c.get("cat") != cid or int(c.get("fase", 1)) != k:
            continue
        for j in o.get("jornadas", []):
            if j["n"] != c["n"]:
                continue
            for q in j["partidos"]:
                if fold(c["local"]) in fold(q["local"]) and fold(c["visitante"]) in fold(q["visitante"]):
                    q["ga"], q["gb"] = c["ga"], c["gb"]; q.pop("ini", None); q["corregido"] = True


def construir(out, textos_cal, textos_jor, pdfs_jor, anterior):
    """Rellena out (jornadas, resultados y clasificación) con los textos de un mismo campeonato/fase."""
    for t in textos_cal:
        out["jornadas"], av = parse_calendario(t)
        out["avisos"] += av
    sp = lambda x: re.sub(r"\.\s+(?=\S)", ".", x) if x else x      # «Ciud. Torrejon» y «Ciud.Torrejon» son el mismo equipo
    for j in out["jornadas"]:
        j["descansa"] = sp(j.get("descansa"))
        for q in j["partidos"]:
            q["local"], q["visitante"] = sp(q["local"]), sp(q["visitante"])
    conservar_resultados(out["jornadas"], anterior)
    for t, dat in zip(textos_jor, pdfs_jor):
        cl = parse_clasificacion(t)
        if cl:
            out["clasificacion"] = cl      # vale la ÚLTIMA clasificación leída (la más reciente), no la primera
        if "nfrentamientos" in t:        # PDF «Jornada y Clasificación»: nombres y marcadores son imágenes -> OCR
            if not dat:
                continue                 # texto guardado de otra ejecución: sin imagen no hay OCR (los resultados ya leídos se conservan)
            try:
                with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
                    f.write(dat); ruta = f.name
                sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
                import ocr_jornada
                res = ocr_jornada.leer(ruta)
                aplicar_jornada_ocr(out["jornadas"], res["prev"], True, out["avisos"])
                aplicar_jornada_ocr(out["jornadas"], res["next"], False, out["avisos"])
            except Exception as e:
                out["avisos"].append(f"No he podido leer las imágenes del PDF de jornada: {e}")
            finally:
                try: os.unlink(ruta)
                except Exception: pass
        else:                             # PDF de horarios con texto normal
            js, av = parse_calendario(t)
            aplicar_jornada_texto(out["jornadas"], js)
    completar_nombres(out["clasificacion"], out["jornadas"], out["avisos"])

STOP_FASE = {"DE", "LA", "EL", "1", "2", "3", "1A", "2A", "3A", "FASE", "CADETE", "INFANTIL", "ALEVIN", "BENJAMIN", "PREBENJAMIN", "CAMPEONATO", "COMPETICION"}
def fase_de(t):
    """Clave del campeonato/fase que nombra un PDF («Competición: …» en calendarios, «CAMPEONATO: …» en los de jornada)."""
    m = re.search(r"Competici[oó]n:\s*(.+)", t) or re.search(r"CAMPEONATO:\s*\n\s*(.+)", t)
    if not m:
        return None
    k = frozenset(w for w in re.findall(r"[A-Z0-9]+", fold(m.group(1))) if w not in STOP_FASE)
    return k or None
def es_calendario(t):
    return "JORNADAS DEL CAMPEONATO" in t



def main():
    solo = sys.argv[1] if len(sys.argv) > 1 else ""
    os.makedirs(os.path.join(SALIDA, "raw"), exist_ok=True)
    enlaces = descubrir_enlaces()
    print(f"{len(enlaces)} PDF en la página")
    for e in enlaces:
        n = unquote(e.rsplit("/", 1)[-1])
        if any(k in fold(n) for k in ("CADETE", "INFANTI", "ALEVIN", "BENJAMIN")) and not any(x in fold(n) for x in EXCLUIR):
            print("   ·", n)
    open(os.path.join(SALIDA, "raw", "enlaces.txt"), "w", encoding="utf-8").write("\n".join(unquote(e) for e in enlaces if e.startswith("http")))
    ahora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    indice, fallos = [], 0
    for cid, nombre, palabras in CATEGORIAS:
        if solo and solo != cid:
            continue
        cal_u, jor_u = elegir(enlaces, palabras)
        out = {"id": cid, "nombre": nombre, "actualizado": ahora, "fuente": {"calendario": cal_u, "jornada": jor_u},
               "jornadas": [], "clasificacion": [], "avisos": []}
        if not cal_u:
            out["avisos"].append("No he encontrado el PDF de calendario en la web del Ayuntamiento.")
        try:
            anterior = json.load(open(os.path.join(SALIDA, cid + ".json"), encoding="utf-8"))
        except (OSError, ValueError):
            anterior = {}
        textos_cal, textos_jor, pdfs_jor = [], [], []
        # Cada PDF por separado: si uno de la web del Ayuntamiento no se puede bajar (timeout), se usa el texto guardado en la última
        # ejecución (sin las imágenes) y los PDF de pdf-local/ se leen igualmente.
        raw = lambda nom: os.path.join(SALIDA, "raw", nom)
        for i, u in enumerate(cal_u[:1]):
            try:
                t = pdf_a_texto(descargar(u)); open(raw(f"{cid}-calendario.txt"), "w", encoding="utf-8").write(t)
            except Exception as e:
                out["avisos"].append(f"No he podido bajar el calendario ({e}); uso el guardado")
                try: t = open(raw(f"{cid}-calendario.txt"), encoding="utf-8").read()
                except OSError: fallos += 1; continue
            textos_cal.append(t)
        nsitio = 0
        for i, u in enumerate(jor_u):
            es_man = os.path.isfile(u)
            try:
                dat = descargar(u)
                if os.environ.get("DIAG") and not es_man: diagnostico(cid, i, dat)
                t = pdf_a_texto(dat)
                if not es_man: open(raw(f"{cid}-jornada{nsitio or ''}.txt"), "w", encoding="utf-8").write(t)
            except Exception as e:
                if es_man:
                    out["avisos"].append(f"No he podido leer {os.path.basename(u)}: {e}"); continue
                out["avisos"].append(f"No he podido bajar un PDF de jornada ({e}); uso el guardado")
                try: t = open(raw(f"{cid}-jornada{nsitio or ''}.txt"), encoding="utf-8").read(); dat = b""
                except OSError: nsitio += 1; continue
            if not es_man: nsitio += 1
            textos_jor.append(t); pdfs_jor.append(dat)
        # Fases: el Ayuntamiento cambia de campeonato (p. ej. «Campeón de invierno» → «Liga de campeón») y su calendario nuevo
        # llega con jornada 1 otra vez. Cada fase se lee por separado: las anteriores se archivan en <id>-fase<k>.json y la última es la vigente.
        fcal = fase_de(textos_cal[0]) if textos_cal else None
        grupos = [[fcal, list(textos_cal[:1]), [], []]]
        for t, dat in zip(textos_jor, pdfs_jor):
            f = fase_de(t)
            if es_calendario(t) and f and fcal and f != fcal and all(g[0] != f for g in grupos):
                grupos.append([f, [t], [], []]); continue
            g = next((g for g in grupos if f and g[0] == f), grupos[-1] if f else grupos[0])
            g[2].append(t); g[3].append(dat)
        def cargar(ruta):
            try: return json.load(open(ruta, encoding="utf-8"))
            except (OSError, ValueError): return {}
        if len(grupos) == 1:
            construir(out, textos_cal, textos_jor, pdfs_jor, anterior)
            aplicar_correcciones(cid, 1, out)
        else:
            o_prev = None
            for k, (f, tc, tj, pj) in enumerate(grupos, 1):
                clave_f = " ".join(sorted(f)) if f else ""
                o = out if k == len(grupos) else {"id": cid, "nombre": nombre, "actualizado": ahora, "fuente": out["fuente"], "jornadas": [], "clasificacion": [], "avisos": []}
                o["fase"] = clave_f
                mn = next((re.search(r"Competici[oó]n:\s*(.+)", x) for x in tc if re.search(r"Competici[oó]n:\s*(.+)", x)), None) or next((re.search(r"CAMPEONATO:\s*\n\s*(.+)", x) for x in tj if re.search(r"CAMPEONATO:\s*\n\s*(.+)", x)), None)
                if mn:
                    nm = re.sub(r"(?i)\b(1ª|1º|2ª|fase)\b|\b(cadete|infantil|alevin|alevín|benjamin|benjamín|prebenjamin|prebenjamín)\b", "", mn.group(1)).strip()
                    o["fase_nombre"] = re.sub(r"\s+", " ", nm).capitalize()
                ruta_k = os.path.join(SALIDA, f"{cid}-fase{k}.json")
                prev = cargar(ruta_k if k < len(grupos) else os.path.join(SALIDA, cid + ".json"))
                if not prev and k == 1:
                    prev = anterior if not anterior.get("fase") else {}
                if prev.get("fase", clave_f) != clave_f:
                    prev = {}
                if k == len(grupos):
                    if prev.get("v_fase") != 2:      # json anterior de antes de separar fases: sus resultados eran de la fase vieja
                        prev = {}
                    o["v_fase"] = 2
                construir(o, tc, tj, pj, prev)
                aplicar_correcciones(cid, k, o)
                o_prev = o
                if k < len(grupos):
                    guardar(ruta_k, o)
                    print(f"  {nombre}: fase archivada {k} ({clave_f}) → {os.path.basename(ruta_k)}")
            out["fase_anteriores"] = len(grupos) - 1
        equipos = sorted({p[k] for j in out["jornadas"] for p in j["partidos"] for k in ("local", "visitante")})
        n_part = sum(len(j["partidos"]) for j in out["jornadas"])
        jug = sum(1 for j in out["jornadas"] for p in j["partidos"] if "ga" in p)
        out["equipos"] = equipos
        guardar(os.path.join(SALIDA, cid + ".json"), out)
        indice.append({"id": cid, "nombre": nombre, "equipos": len(equipos), "jornadas": len(out["jornadas"]), "partidos": n_part,
                       "jugados": jug, "juncal": any(("JUNCAL" in fold(e) or "JUCAL" in fold(e)) for e in equipos), "avisos": len(out["avisos"]), "actualizado": ahora})
        print(f"{nombre:18} equipos={len(equipos):2} jornadas={len(out['jornadas']):2} partidos={n_part:3} con_resultado={jug:3} "
              f"clasif={len(out['clasificacion']):2} avisos={len(out['avisos'])}")
    if not solo:
        guardar(os.path.join(SALIDA, "index.json"), {"actualizado": ahora, "categorias": indice})
    if fallos == len(CATEGORIAS):
        raise SystemExit("Ninguna categoría se ha podido leer")


if __name__ == "__main__":
    main()