"""Agen untuk tugas berlangkah majemuk (mis. kompatibilitas dua komponen lalu simpan draf).
Batas langkah, tool berbatas kewenangan, persetujuan manusia pada tool tulis."""
import json

from . import config, llm, tools
from .pipeline import _sistem

SKEMA_TOOL = [
    {"name": "cari_datasheet", "description": "Cari bagian dokumen. Satu komponen/parameter per kueri; untuk kompatibilitas panggil dua kali.",
     "input_schema": {"type": "object", "properties": {"kueri": {"type": "string"}}, "required": ["kueri"]}},
    {"name": "cek_batas", "description": "Bandingkan nilai dengan batas yang DITEMUKAN via cari_datasheet.",
     "input_schema": {"type": "object", "properties": {"nilai": {"type": "number"}, "batas": {"type": "number"},
                      "jenis": {"type": "string", "enum": ["abs_max", "max", "min"]}}, "required": ["nilai", "batas", "jenis"]}},
    {"name": "hitung_pembagi_tegangan", "description": "Vout = Vin*R2/(R1+R2).",
     "input_schema": {"type": "object", "properties": {"vin": {"type": "number"}, "r1": {"type": "number"}, "r2": {"type": "number"}}, "required": ["vin", "r1", "r2"]}},
    {"name": "hitung_anggaran_arus", "description": "Jumlahkan arus (satuan sama).",
     "input_schema": {"type": "object", "properties": {"daftar_arus": {"type": "array", "items": {"type": "number"}}}, "required": ["daftar_arus"]}},
    {"name": "simpan_ringkasan_desain", "description": "Simpan ringkasan; HANYA bila pengguna memintanya. Perlu persetujuan manusia.",
     "input_schema": {"type": "object", "properties": {"nama": {"type": "string"}, "isi": {"type": "string"}}, "required": ["nama", "isi"]}},
]


def jalankan_tool(nama, args, retriever, terambil, setuju):
    if nama == "cari_datasheet":
        r = tools.cari_datasheet(retriever, args.get("kueri", ""))
        for c in r.get("chunk", []):
            terambil[c["chunk_id"]] = c["teks"]
        return r
    if nama == "cek_batas":
        return tools.cek_batas(args.get("nilai"), args.get("batas"), args.get("jenis"))
    if nama == "hitung_pembagi_tegangan":
        return tools.hitung_pembagi_tegangan(args.get("vin"), args.get("r1"), args.get("r2"))
    if nama == "hitung_anggaran_arus":
        return tools.hitung_anggaran_arus(args.get("daftar_arus"))
    if nama == "simpan_ringkasan_desain":
        return tools.simpan_ringkasan_desain(args.get("nama"), args.get("isi"), setuju)
    return {"error": f"tool tidak dikenal: {nama}"}


def jalankan_agen(permintaan, retriever, setuju=tools.setuju_lewat_terminal):
    """Kembalikan (teks_akhir, chunk_terambil). Validasi skema akhir dilakukan pemanggil dengan schema.validasi bila keluarannya JSON."""
    pesan = [{"role": "user", "content": permintaan}]
    terambil = {}
    for langkah in range(config.MAKS_LANGKAH_AGEN):
        r = llm.panggil(_sistem(), pesan, tools=SKEMA_TOOL, label=f"agen-{langkah}")
        if r.stop_reason != "tool_use":
            return llm.teks_dari(r), terambil
        pesan.append({"role": "assistant", "content": r.content})
        hasil_tool = []
        for b in r.content:
            if b.type == "tool_use":
                out = jalankan_tool(b.name, b.input, retriever, terambil, setuju)
                hasil_tool.append({"type": "tool_result", "tool_use_id": b.id,
                                   "content": json.dumps(out, ensure_ascii=False), "is_error": "error" in out})
        pesan.append({"role": "user", "content": hasil_tool})
    return json.dumps({"status": "GAGAL_VALIDASI", "pesan": f"Batas {config.MAKS_LANGKAH_AGEN} langkah tercapai; berhenti.", "hasil": []}), terambil
