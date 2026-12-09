"""Validator skema DATAR (satu objek per nilai) untuk aplikasi web. Validasi oleh KODE, bukan model.
Aturan: skema tertutup, bukti harfiah di chunk rujukan, nilai di bukti, rujukan hanya dari chunk terambil,
dan (config KONDISI_HARFIAH) kondisi harus kutipan dari chunk rujukan."""
import re

from .schema import JENIS_NILAI, SATUAN, STATUS, angka_ada_di_teks, norm

KONDISI_HARFIAH = True
KUNCI = {"status", "komponen", "parameter", "jenis_nilai", "nilai", "satuan", "kondisi", "bukti", "rujukan"}

JSON_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": sorted(KUNCI),
    "properties": {
        "status": {"enum": sorted(STATUS)}, "komponen": {"type": "string"}, "parameter": {"type": "string"},
        "jenis_nilai": {"enum": sorted(JENIS_NILAI)}, "nilai": {"type": ["number", "null"]},
        "satuan": {"enum": sorted(SATUAN)}, "kondisi": {"type": ["string", "null"]},
        "bukti": {"type": "string"}, "rujukan": {"type": "string"},
    },
}


def id_chunk_dari(rujukan: str):
    return re.findall(r"c\d{4}", rujukan or "")


def _validasi_baris(b, terambil: dict, p: str):
    g = []
    if not isinstance(b, dict) or set(b) != KUNCI:
        return [f"{p}: kunci harus persis {sorted(KUNCI)}"]
    if b["status"] not in STATUS:
        g.append(f"{p}: status tidak sah {b['status']!r}")
    if b["jenis_nilai"] not in JENIS_NILAI:
        g.append(f"{p}: jenis_nilai tidak sah {b['jenis_nilai']!r}")
    if b["satuan"] not in SATUAN:
        g.append(f"{p}: satuan tidak sah {b['satuan']!r}")
    for k in ("komponen", "parameter", "bukti", "rujukan"):
        if not isinstance(b[k], str):
            g.append(f"{p}: {k} harus string")
    n = b["nilai"]
    if n is not None and (isinstance(n, bool) or not isinstance(n, (int, float))):
        g.append(f"{p}: nilai harus angka atau null")
    if b["kondisi"] is not None and not isinstance(b["kondisi"], str):
        g.append(f"{p}: kondisi harus string atau null")
    if g:
        return g
    if b["status"] != "BERHASIL":
        if n is not None:
            g.append(f"{p}: status {b['status']} tidak boleh memuat nilai")
        if b["bukti"].strip():
            g.append(f"{p}: status {b['status']} tidak boleh memuat bukti")
        return g
    if n is None and b["jenis_nilai"] != "tidak_dapat_ditentukan":
        g.append(f"{p}: nilai null hanya untuk jenis_nilai tidak_dapat_ditentukan")
    ids = [i for i in id_chunk_dari(b["rujukan"]) if i in terambil]
    if not id_chunk_dari(b["rujukan"]):
        g.append(f"{p}: rujukan tidak memuat id chunk (mis. 'c0007 hal. 12')")
    elif not ids:
        g.append(f"{p}: rujukan {b['rujukan']!r} bukan chunk yang terambil")
    bukti = norm(b["bukti"])
    if not bukti:
        g.append(f"{p}: bukti kosong")
    elif ids and not any(bukti in norm(terambil[i]) for i in ids):
        g.append(f"{p}: bukti tidak muncul harfiah di chunk rujukan")
    if bukti and n is not None and not angka_ada_di_teks(n, bukti):
        g.append(f"{p}: nilai {n} tidak muncul di bukti")
    if KONDISI_HARFIAH and b["kondisi"] and ids:
        kond = norm(b["kondisi"]).lower()
        if not any(kond in norm(terambil[i]).lower() for i in ids):
            g.append(f"{p}: kondisi bukan kutipan dari chunk rujukan (dilarang menambah teks sendiri)")
    return g


def validasi(keluaran, terambil: dict):
    """Kembalikan (daftar_baris, daftar_galat). Menerima satu objek atau daftar objek."""
    baris = keluaran if isinstance(keluaran, list) else [keluaran]
    if not baris:
        return [], ["keluaran kosong"]
    galat = []
    for i, b in enumerate(baris):
        galat += _validasi_baris(b, terambil, f"baris[{i}]")
    status = {b.get("status") for b in baris if isinstance(b, dict)}
    if "BERHASIL" in status and len(status) > 1:
        galat.append("status campuran: BERHASIL tidak boleh bersama status lain")
    if status - {"BERHASIL"} and len(baris) > 1:
        galat.append("status penolakan/klarifikasi harus satu objek")
    return baris, galat
