"""Tool + batas kewenangan. Tool gagal -> {"error": ...}; hasil kosong juga error (bukan 'aman')."""
import math
import re

from . import config


def cari_datasheet(retriever, kueri: str):
    """BACA. Hanya membaca indeks."""
    if not kueri or not kueri.strip():
        return {"error": "kueri kosong"}
    hits = [(c, s) for c, s in retriever.cari(kueri) if s >= config.AMBANG_SKOR]
    if not hits:
        return {"error": "tidak ada chunk yang cukup mirip"}
    return {"chunk": [{"chunk_id": c["id"], "komponen": c["komponen"], "halaman": c["halaman"],
                       "bagian": c["bagian"], "skor": round(s, 3), "teks": c["teks"]} for c, s in hits]}


def cek_batas(nilai, batas, jenis: str):
    """BACA, komputasi murni. 'batas' wajib dari hasil cari_datasheet, bukan dari ingatan model."""
    try:
        nilai, batas = float(nilai), float(batas)
    except (TypeError, ValueError):
        return {"error": "nilai/batas harus angka"}
    if jenis in ("abs_max", "max"):
        lulus = nilai <= batas
    elif jenis == "min":
        lulus = nilai >= batas
    else:
        return {"error": f"jenis '{jenis}' tidak didukung (abs_max, max, min)"}
    return {"lulus": lulus, "selisih": round(batas - nilai, 6), "jenis": jenis}


def hitung_pembagi_tegangan(vin, r1, r2):
    """BACA, komputasi murni: Vout = Vin * R2 / (R1 + R2)."""
    try:
        vin, r1, r2 = float(vin), float(r1), float(r2)
    except (TypeError, ValueError):
        return {"error": "vin, r1, r2 harus angka"}
    if r1 + r2 == 0 or r1 < 0 or r2 < 0:
        return {"error": "r1, r2 tidak valid"}
    return {"vout": vin * r2 / (r1 + r2)}


def hitung_anggaran_arus(daftar_arus):
    """BACA. Menjumlahkan arus; ada nilai tak dikenal -> error, bukan hasil sebagian."""
    if not daftar_arus:
        return {"error": "daftar kosong"}
    try:
        return {"total": math.fsum(float(x) for x in daftar_arus)}
    except (TypeError, ValueError):
        return {"error": "ada arus yang tidak diketahui/bukan angka"}


def simpan_ringkasan_desain(nama: str, isi: str, setuju):
    """TULIS, WAJIB persetujuan manusia. Hanya menulis ke keluaran/draf/, tidak menimpa."""
    if not re.fullmatch(r"[\w\-]{1,60}", nama or ""):
        return {"error": "nama tidak sah (huruf, angka, _ dan - saja)"}
    if not isi or not isi.strip():
        return {"error": "isi kosong"}
    if not setuju(nama, isi):
        return {"error": "ditolak oleh manusia, tidak disimpan"}
    config.DRAF_DIR.mkdir(parents=True, exist_ok=True)
    path = config.DRAF_DIR / f"{nama}.md"
    if path.exists():
        return {"error": "berkas sudah ada; tidak menimpa"}
    path.write_text(isi, encoding="utf-8")
    try:
        lokasi = str(path.relative_to(config.ROOT))
    except ValueError:
        lokasi = str(path)
    return {"tersimpan": lokasi}


def setuju_lewat_terminal(nama: str, isi: str) -> bool:
    print(f"\n--- Simpan '{nama}'? ---\n{isi}\n---")
    return input("Setujui penyimpanan? (y/N) ").strip().lower() == "y"
