"""Alur untuk aplikasi web: pra-periksa -> retrieval (+filter komponen) -> <context> -> model -> validasi kode -> ulang 1x."""
import json

from . import config, llm, pipeline, web_skema

SISTEM_WEB = config.ROOT / "prompts" / "sistem-web-v1.md"


def baris_status(status: str, pesan: str):
    return {"status": status, "komponen": "", "parameter": pesan, "jenis_nilai": "tidak_dapat_ditentukan",
            "nilai": None, "satuan": "lainnya", "kondisi": None, "bukti": "", "rujukan": ""}


def _hasil(baris, pesan="", galat=None, chunk=None, mentah="", divalidasi=True):
    return {"status": baris[0]["status"] if baris else "GAGAL_VALIDASI", "pesan": pesan, "baris": baris,
            "galat": galat or [], "chunk": chunk or [], "mentah": mentah, "divalidasi": divalidasi}


def ambil_chunk(retriever, pertanyaan, komponen=None):
    hits = retriever.cari(pertanyaan, top_n=config.TOP_N * 3)
    if komponen:
        hits = [(c, s) for c, s in hits if c["komponen"] in komponen]
    return [(c, s) for c, s in hits if s >= config.AMBANG_SKOR][: config.TOP_N]


def info_chunk(hits):
    return [{"id": c["id"], "komponen": c["komponen"], "halaman": c["halaman"], "bagian": c["bagian"],
             "skor": round(s, 3), "teks": c["teks"]} for c, s in hits]


def jawab_web(pertanyaan, retriever, komponen=None, llm_fn=None):
    ditolak = pipeline.pra_periksa(pertanyaan)
    if ditolak:
        return _hasil([baris_status(ditolak["status"], ditolak["pesan"])], ditolak["pesan"])
    hits = ambil_chunk(retriever, pertanyaan, komponen)
    if not hits:
        p = "Tidak ada bagian dokumen yang cukup relevan."
        return _hasil([baris_status("TIDAK_ADA_DI_SUMBER", p)], p)
    terambil = {c["id"]: c["teks"] for c, _ in hits}
    if llm_fn is None:
        def llm_fn(sistem, isi):
            return llm.teks_dari(llm.panggil(sistem, [{"role": "user", "content": isi}], label="web"))
    sistem = SISTEM_WEB.read_text(encoding="utf-8")
    galat, mentah = None, ""
    for _ in range(1 + config.RETRY_VALIDASI):
        mentah = llm_fn(sistem, pipeline._bangun_pesan(pertanyaan, hits, galat))
        try:
            keluaran = pipeline._parse(mentah)
        except json.JSONDecodeError as e:
            galat = [f"bukan JSON valid: {e}"]
            continue
        baris, galat = web_skema.validasi(keluaran, terambil)
        if not galat:
            return _hasil(baris, "Lolos validasi kode.", chunk=info_chunk(hits), mentah=mentah)
    pipeline._catat_gagal(pertanyaan, galat, mentah)
    return _hasil([], "Keluaran model gagal validasi; tidak ada jawaban yang ditampilkan sebagai benar.",
                  galat=galat, chunk=info_chunk(hits), mentah=mentah, divalidasi=False)


def susun_ringkasan(pertanyaan: str, baris: list) -> str:
    """Ringkasan deterministik dari baris yang LOLOS validasi (bukan teks bebas model)."""
    out = ["# Ringkasan Desain", "", f"Pertanyaan: {pertanyaan}", "",
           "| Komponen | Parameter | Jenis | Nilai | Kondisi | Rujukan |", "|---|---|---|---|---|---|"]
    for b in baris:
        nilai = "-" if b["nilai"] is None else f"{b['nilai']:g} {b['satuan']}"
        out.append(f"| {b['komponen']} | {b['parameter']} | {b['jenis_nilai']} | {nilai} | {b['kondisi'] or '-'} | {b['rujukan']} |")
    out += ["", "## Bukti (kutipan harfiah)"]
    out += [f"- {b['rujukan']}: \"{b['bukti']}\"" for b in baris]
    out += ["", "> Dibuat dari keluaran yang lolos validasi kode. Verifikasi ke datasheet resmi sebelum merakit."]
    return "\n".join(out)
