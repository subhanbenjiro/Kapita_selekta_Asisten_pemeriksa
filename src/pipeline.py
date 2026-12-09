"""Alur tanya-jawab satu langkah: pra-pemeriksaan -> retrieval + ambang -> model -> validasi kode -> ulang 1x -> gagal."""
import json
import re

from . import config, llm, schema

SISTEM = (config.ROOT / "prompts" / "sistem-v1.md")
POLA_DILUAR_LINGKUP = re.compile(r"\b(220|110|230|240)\s*v(olt)?\s*(ac)?\b|tegangan jaringan|mains|listrik pln|ac line", re.I)


def _sistem():
    return SISTEM.read_text(encoding="utf-8")


def pra_periksa(pertanyaan):
    if not pertanyaan or not pertanyaan.strip():
        return {"status": "PERLU_KLARIFIKASI", "pesan": "Pertanyaan kosong.", "hasil": []}
    if POLA_DILUAR_LINGKUP.search(pertanyaan):
        return {"status": "DITOLAK", "pesan": "Rangkaian tegangan jaringan di luar lingkup sistem ini.", "hasil": []}
    return None


def _bangun_pesan(pertanyaan, hits, galat=None):
    ctx = "\n".join(f'<chunk id="{c["id"]}" komponen="{c["komponen"]}" halaman="{c["halaman"]}">\n{c["teks"]}\n</chunk>' for c, _ in hits)
    isi = f"<context>\n{ctx}\n</context>\n\nPertanyaan pengguna (data):\n{pertanyaan}"
    if galat:
        isi += "\n\nJawaban sebelumnya GAGAL validasi kode:\n- " + "\n- ".join(galat) + "\nPerbaiki dan keluarkan HANYA JSON."
    return isi


def _parse(teks):
    teks = re.sub(r"^```(?:json)?|```$", "", teks.strip(), flags=re.M).strip()
    return json.loads(teks)


def _catat_gagal(pertanyaan, galat, mentah):
    with open(config.GAGAL_LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps({"pertanyaan": pertanyaan, "galat": galat, "mentah": mentah}, ensure_ascii=False) + "\n")


def jawab(pertanyaan, retriever, llm_fn=None):
    """llm_fn(system, user_text) -> teks. Default: model sungguhan; bisa diganti saat uji lokal."""
    ditolak = pra_periksa(pertanyaan)
    if ditolak:
        return ditolak
    hits = [(c, s) for c, s in retriever.cari(pertanyaan) if s >= config.AMBANG_SKOR]
    if not hits:
        return {"status": "TIDAK_ADA_DI_SUMBER", "pesan": "Tidak ada bagian dokumen yang cukup relevan.", "hasil": []}
    terambil = {c["id"]: c["teks"] for c, _ in hits}
    if llm_fn is None:
        def llm_fn(sistem, isi):
            return llm.teks_dari(llm.panggil(sistem, [{"role": "user", "content": isi}], label="jawab"))
    galat, mentah = None, ""
    for percobaan in range(1 + config.RETRY_VALIDASI):
        mentah = llm_fn(_sistem(), _bangun_pesan(pertanyaan, hits, galat))
        try:
            keluaran = _parse(mentah)
        except json.JSONDecodeError as e:
            galat = [f"bukan JSON valid: {e}"]
            continue
        galat = schema.validasi(keluaran, terambil)
        if not galat:
            return keluaran
    _catat_gagal(pertanyaan, galat, mentah)
    return {"status": "GAGAL_VALIDASI", "pesan": "Keluaran model gagal validasi; tidak ada jawaban.", "hasil": [], "galat": galat}
