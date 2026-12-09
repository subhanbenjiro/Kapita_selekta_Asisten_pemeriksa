"""Uji validator skema datar dan alur web TANPA model. Teks FIKTIF (KOMPONEN-X)."""
import json
from src import rag, web_core, web_skema as ws

TEKS = "Absolute Maximum Ratings\nSupply voltage VDD  -0.3 to 4.0 V\nRecommended operating VDD 3.0 to 3.6 V"
T = {"c0001": TEKS}
CH = {"id": "c0001", "komponen": "KOMPONEN-X", "dokumen": "Fiktif", "jenis": "datasheet", "halaman": 1, "bagian": "Ratings", "teks": TEKS}
RET = rag.Retriever([CH])


def baris(**kw):
    b = {"status": "BERHASIL", "komponen": "KOMPONEN-X", "parameter": "VDD", "jenis_nilai": "abs_max", "nilai": 4.0,
         "satuan": "V", "kondisi": None, "bukti": "Supply voltage VDD -0.3 to 4.0 V", "rujukan": "c0001 hal. 1"}
    b.update(kw)
    return b


def test_lolos_objek_dan_daftar():
    assert ws.validasi(baris(), T)[1] == []
    assert ws.validasi([baris(), baris(jenis_nilai="rekomendasi", nilai=3.6, bukti="Recommended operating VDD 3.0 to 3.6 V")], T)[1] == []


def test_bukti_tidak_harfiah():
    assert any("harfiah" in g for g in ws.validasi(baris(bukti="maksimum 4 V"), T)[1])


def test_nilai_tak_ada_di_bukti():
    assert any("tidak muncul di bukti" in g for g in ws.validasi(baris(nilai=5.0), T)[1])


def test_rujukan_bukan_chunk_terambil_atau_tanpa_id():
    assert ws.validasi(baris(rujukan="c9999"), T)[1]
    assert ws.validasi(baris(rujukan="halaman 1"), T)[1]


def test_kondisi_opini_ditolak():
    g = ws.validasi(baris(kondisi="Aman asalkan memakai pembagi tegangan eksternal"), T)[1]
    assert any("kondisi" in x for x in g)


def test_kondisi_kutipan_lolos():
    assert ws.validasi(baris(kondisi="Supply voltage"), T)[1] == []


def test_penolakan_tak_boleh_bernilai_atau_berbukti():
    n = baris(status="DITOLAK", nilai=None, bukti="", rujukan="", jenis_nilai="tidak_dapat_ditentukan", satuan="lainnya")
    assert ws.validasi(n, T)[1] == []
    assert ws.validasi({**n, "nilai": 3.0}, T)[1]
    assert ws.validasi({**n, "bukti": "x"}, T)[1]


def test_kunci_dan_enum_tertutup():
    assert ws.validasi({**baris(), "ekstra": 1}, T)[1]
    assert ws.validasi(baris(satuan="volt"), T)[1]
    assert ws.validasi(baris(jenis_nilai="maksimum"), T)[1]


def test_alur_web_tanpa_model():
    def terlarang(*a):
        raise AssertionError("model tidak boleh dipanggil")
    assert web_core.jawab_web("rancang catu dari 220 V AC", RET, llm_fn=terlarang)["status"] == "DITOLAK"
    assert web_core.jawab_web("  ", RET, llm_fn=terlarang)["status"] == "PERLU_KLARIFIKASI"
    assert web_core.jawab_web("kuantum gravitasi zebra", RET, llm_fn=terlarang)["status"] == "TIDAK_ADA_DI_SUMBER"


def test_alur_web_valid_dan_gagal(tmp_path, monkeypatch):
    from src import config
    monkeypatch.setattr(config, "GAGAL_LOG", tmp_path / "gagal.jsonl")
    ok = web_core.jawab_web("supply voltage VDD KOMPONEN-X", RET, llm_fn=lambda s, i: json.dumps([baris()]))
    assert ok["status"] == "BERHASIL" and ok["divalidasi"]
    n = {"i": 0}

    def buruk(s, i):
        n["i"] += 1
        return json.dumps([baris(bukti="karangan")])
    g = web_core.jawab_web("supply voltage VDD KOMPONEN-X", RET, llm_fn=buruk)
    assert not g["divalidasi"] and n["i"] == 2 and (tmp_path / "gagal.jsonl").exists()
    assert "Ringkasan" in web_core.susun_ringkasan("q", ok["baris"])
