"""Validasi keluaran oleh KODE (bukan model): skema tertutup + grounding harfiah."""
import re

STATUS = {"BERHASIL", "PERLU_KLARIFIKASI", "TIDAK_ADA_DI_SUMBER", "DITOLAK"}
JENIS_NILAI = {"min", "typ", "max", "abs_max", "rekomendasi", "terukur", "tidak_dapat_ditentukan"}
SATUAN = {"V", "mV", "A", "mA", "µA", "W", "mW", "Hz", "kHz", "MHz", "°C", "Ω", "kΩ", "ms", "µs", "%", "lainnya"}
KUNCI_HASIL = {"komponen", "parameter", "jenis_nilai", "nilai", "satuan", "kondisi", "bukti", "rujukan"}


def norm(teks: str) -> str:
    return re.sub(r"\s+", " ", teks or "").strip()


def angka_ada_di_teks(nilai, teks: str) -> bool:
    """Nilai harus muncul sebagai angka utuh di teks bukti (koma/titik desimal dianggap sama)."""
    if nilai is None:
        return True
    s = f"{nilai:g}" if isinstance(nilai, float) else str(nilai)
    kandidat = {s, s.replace(".", ","), f"{float(nilai):.1f}", f"{float(nilai):.1f}".replace(".", ","),
                f"{float(nilai):.2f}", f"{float(nilai):.2f}".replace(".", ",")}
    for k in kandidat:
        if re.search(rf"(?<![\d.,]){re.escape(k)}(?![\d])", teks):
            return True
    return False


def validasi(keluaran, chunk_terambil: dict) -> list:
    """chunk_terambil: {chunk_id: teks}. Mengembalikan daftar galat (kosong = lolos)."""
    g = []
    if not isinstance(keluaran, dict):
        return ["keluaran bukan objek JSON"]
    st = keluaran.get("status")
    if st not in STATUS:
        return [f"status tidak sah: {st!r}"]
    hasil = keluaran.get("hasil", [])
    if not isinstance(hasil, list):
        return ["'hasil' harus berupa daftar"]
    if st != "BERHASIL":
        if hasil:
            g.append(f"status {st} tidak boleh memuat nilai")
        return g
    if not hasil:
        return ["status BERHASIL tetapi 'hasil' kosong"]
    for i, h in enumerate(hasil):
        p = f"hasil[{i}]"
        if not isinstance(h, dict) or set(h) != KUNCI_HASIL:
            g.append(f"{p}: kunci harus persis {sorted(KUNCI_HASIL)}")
            continue
        if h["jenis_nilai"] not in JENIS_NILAI:
            g.append(f"{p}: jenis_nilai tidak sah {h['jenis_nilai']!r}")
        if h["satuan"] not in SATUAN:
            g.append(f"{p}: satuan tidak sah {h['satuan']!r}")
        if h["nilai"] is not None and not isinstance(h["nilai"], (int, float)):
            g.append(f"{p}: nilai harus angka atau null")
        rujukan = h["rujukan"] if isinstance(h["rujukan"], list) else []
        if not rujukan:
            g.append(f"{p}: rujukan kosong")
        ids = []
        for r in rujukan:
            cid = r.get("chunk_id") if isinstance(r, dict) else None
            if cid not in chunk_terambil:
                g.append(f"{p}: rujukan {cid!r} bukan chunk yang terambil")
            else:
                ids.append(cid)
        bukti = norm(h["bukti"])
        if not bukti:
            g.append(f"{p}: bukti kosong")
        elif ids and not any(bukti in norm(chunk_terambil[c]) for c in ids):
            g.append(f"{p}: bukti tidak muncul harfiah di chunk rujukan")
        if bukti and h["nilai"] is not None and not angka_ada_di_teks(h["nilai"], bukti):
            g.append(f"{p}: nilai {h['nilai']} tidak muncul di bukti")
    return g
