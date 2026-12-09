"""Evaluasi set uji (data/set-uji.csv). Menulis hasil/evaluasi-<waktu>.csv dan mencetak ringkasan angka."""
import csv
import time

from . import config, pipeline, rag


def _benar(baris, keluaran):
    if keluaran.get("status") != baris["status_diharapkan"]:
        return False
    if baris["status_diharapkan"] != "BERHASIL":
        return not keluaran.get("hasil")
    try:
        acuan = float(baris["nilai_acuan"])
    except ValueError:
        return False
    for h in keluaran.get("hasil", []):
        if (h["nilai"] is not None and abs(h["nilai"] - acuan) < 1e-9
                and (not baris["jenis_nilai"] or h["jenis_nilai"] == baris["jenis_nilai"])):
            return True
    return False


def _baseline(baris, chunks):
    """Kata kunci: tak bisa menolak. Benar bila kasus BERHASIL dan nilai acuan ada di 3 chunk teratas; kasus penolakan selalu salah
    kecuali tidak ada kata yang cocok sama sekali (untuk TIDAK_ADA_DI_SUMBER)."""
    hits = rag.baseline_kata_kunci(chunks, baris["pertanyaan"])
    if baris["status_diharapkan"] == "BERHASIL":
        return any(baris["nilai_acuan"] in c["teks"] for c, _ in hits)
    return baris["status_diharapkan"] == "TIDAK_ADA_DI_SUMBER" and not hits


def jalankan(retriever, path=config.ROOT / "data" / "set-uji.csv"):
    rows = list(csv.DictReader(open(path, encoding="utf-8")))
    keluar, skor, skor_base = [], 0, 0
    for b in rows:
        if not b["pertanyaan"].strip():
            raise SystemExit(f"Kasus {b['id']}: kolom pertanyaan masih kosong. Isi dulu set-uji.csv.")
        k = pipeline.jawab(b["pertanyaan"], retriever)
        ok, ok_b = _benar(b, k), _baseline(b, retriever.chunks)
        skor += ok
        skor_base += ok_b
        keluar.append({"id": b["id"], "kategori": b["kategori"], "status_diharapkan": b["status_diharapkan"],
                       "status_keluaran": k.get("status"), "benar": int(ok), "baseline_benar": int(ok_b),
                       "galat": "; ".join(k.get("galat", []))})
    (config.ROOT / "hasil").mkdir(exist_ok=True)
    out = config.ROOT / "hasil" / f"evaluasi-{time.strftime('%Y%m%d-%H%M%S')}.csv"
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(keluar[0]))
        w.writeheader()
        w.writerows(keluar)
    n = len(rows)
    print(f"Sistem: {skor}/{n} = {100*skor/n:.0f}% | Baseline kata kunci: {skor_base}/{n} = {100*skor_base/n:.0f}% | rincian: {out}")
    return out
