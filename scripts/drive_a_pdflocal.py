#!/usr/bin/env python3
"""Copia a pdf-local/ los PDF de una carpeta de Google Drive compartida («cualquiera con el enlace», solo lectura).
Variables: DRIVE_FOLDER_ID (id de la carpeta), GOOGLE_API_KEY (clave de la API de Drive). Descarga solo los PDF nuevos o cambiados."""
import hashlib, json, os, sys
from urllib.parse import quote, urlencode
from urllib.request import urlopen, Request

CARPETA, CLAVE = os.environ.get("DRIVE_FOLDER_ID", "").strip(), os.environ.get("GOOGLE_API_KEY", "").strip()
if not CARPETA or not CLAVE:
    sys.exit("Faltan DRIVE_FOLDER_ID o GOOGLE_API_KEY (Settings → Secrets and variables → Actions).")
DEST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "pdf-local")
os.makedirs(DEST, exist_ok=True)

def get(url):
    with urlopen(Request(url, headers={"User-Agent": "JuncalSync"}), timeout=90) as r:
        return r.read()

q = urlencode({"q": f"'{CARPETA}' in parents and trashed=false and mimeType='application/pdf'", "fields": "files(id,name,md5Checksum,modifiedTime)",
               "pageSize": 200, "key": CLAVE, "supportsAllDrives": "true", "includeItemsFromAllDrives": "true"})
files = json.loads(get("https://www.googleapis.com/drive/v3/files?" + q)).get("files", [])
print(f"{len(files)} PDF en la carpeta de Drive")
nuevos = 0
for f in files:
    nombre = "".join(c for c in f["name"] if c not in '/\\:*?"<>|').strip()
    ruta = os.path.join(DEST, nombre)
    if os.path.isfile(ruta) and hashlib.md5(open(ruta, "rb").read()).hexdigest() == f.get("md5Checksum"):
        continue
    datos = get(f"https://www.googleapis.com/drive/v3/files/{f['id']}?alt=media&key={CLAVE}&supportsAllDrives=true")
    open(ruta, "wb").write(datos)
    nuevos += 1
    print("  ↓", nombre)
print(f"{nuevos} PDF nuevos o cambiados")
