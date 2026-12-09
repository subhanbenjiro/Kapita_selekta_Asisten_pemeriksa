"""Aplikasi web Streamlit. Jalankan:  streamlit run app.py
Model mengusulkan, kode memvalidasi, manusia menyetujui (dialog konfirmasi sebelum menulis berkas)."""
import os
import re
import time

import pandas as pd
import streamlit as st

from src import config, rag, tools, web_core

st.set_page_config(page_title="Pemeriksa Datasheet IoT", page_icon="🔌", layout="wide")
st.markdown("""<style>
.badge{display:inline-block;padding:.15rem .7rem;border-radius:999px;font-weight:700;font-size:.85rem}
.b-BERHASIL{background:#064e3b;color:#6ee7b7}.b-PERLU_KLARIFIKASI{background:#78350f;color:#fcd34d}
.b-TIDAK_ADA_DI_SUMBER{background:#1e293b;color:#94a3b8}.b-DITOLAK{background:#7f1d1d;color:#fca5a5}
.b-GAGAL_VALIDASI{background:#581c87;color:#d8b4fe}
.bukti{border-left:3px solid #22d3ee;padding:.4rem .8rem;background:#0f172a;font-family:monospace;white-space:pre-wrap}
</style>""", unsafe_allow_html=True)


@st.cache_resource
def muat_retriever(mtime):
    return rag.Retriever.muat() if config.INDEX_PATH.exists() else None


retriever = muat_retriever(config.INDEX_PATH.stat().st_mtime if config.INDEX_PATH.exists() else 0)
ada_kunci = bool(os.getenv("ANTHROPIC_API_KEY"))

# ---------------- Sidebar ----------------
with st.sidebar:
    st.header("Status sistem")
    st.write(f"Indeks: {'✅ ' + str(len(retriever.chunks)) + ' chunk' if retriever else '❌ belum ada'}")
    st.write(f"Kunci API: {'✅ terbaca dari lingkungan' if ada_kunci else '❌ tidak ada (mode pencarian saja)'}")
    st.write(f"Model: `{config.MODEL}`")
    config.AMBANG_SKOR = st.slider("Ambang skor kemiripan", 0.0, 1.0, float(config.AMBANG_SKOR), 0.01,
                                   help="Di bawah ambang → TIDAK_ADA_DI_SUMBER. Catat nilai akhir yang Anda pilih di rancangan.")
    pakai_model = st.toggle("Panggil model", value=ada_kunci, disabled=not ada_kunci)
    st.caption("Sistem ini bantuan baca, bukan jaminan. Selalu cek ke datasheet resmi.")

st.title("🔌 Asisten Pemeriksa Spesifikasi dan Kompatibilitas Komponen")
st.caption("Datasheet → JSON terstruktur + kutipan bukti harfiah · Model mengusulkan, kode memvalidasi, manusia menyetujui")

if st.session_state.get("notif"):
    tipe, teks = st.session_state.pop("notif")
    (st.success if tipe == "ok" else st.error)(teks)


@st.dialog("Konfirmasi Simpan")
def konfirmasi_simpan(nama, isi):
    st.write(f"Berkas baru: `keluaran/draf/{nama}.md`")
    st.code(isi, language="markdown")
    st.warning("Tindakan ini menulis berkas ke disk. Periksa isinya dulu.")
    c1, c2 = st.columns(2)
    if c1.button("Setujui & Simpan", type="primary", width="stretch"):
        r = tools.simpan_ringkasan_desain(nama, isi, lambda n, i: True)  # persetujuan = klik tombol ini
        st.session_state["notif"] = ("ok", f"Tersimpan: {r['tersimpan']}") if "tersimpan" in r else ("err", r["error"])
        st.rerun()
    if c2.button("Batal", width="stretch"):
        st.session_state["notif"] = ("err", "Penyimpanan dibatalkan, tidak ada berkas ditulis.")
        st.rerun()


tab1, tab2, tab3 = st.tabs(["Pemeriksa Datasheet & Kompatibilitas", "Kalkulator Rangkaian IoT", "Ringkasan Desain Tersimpan"])

# ---------------- Tab 1 ----------------
with tab1:
    if retriever is None:
        st.warning("Indeks belum ada. Taruh PDF di `data/pdf/`, isi `data/manifest.json`, lalu jalankan `python -m src.main ingest`.")
    else:
        opsi = sorted({c["komponen"] for c in retriever.chunks})
        pilih = st.multiselect("Batasi ke komponen/dokumen (kosong = semua)", opsi)
        q = st.text_area("Pertanyaan spesifikasi atau kompatibilitas", height=90,
                         placeholder="mis. Berapa batas mutlak tegangan catu dan tegangan kerja yang direkomendasikan?")
        if st.button("Cari", type="primary"):
            if pakai_model:
                with st.spinner("Memproses…"):
                    h = web_core.jawab_web(q, retriever, pilih)
                h["q"] = q
            else:
                hits = web_core.ambil_chunk(retriever, q, pilih)
                h = {"q": q, "tanpa_model": True, "chunk": web_core.info_chunk(hits)}
            st.session_state["hasil"] = h

        h = st.session_state.get("hasil")
        if h and h.get("tanpa_model"):
            st.info("Mode pencarian saja (model tidak dipanggil). Ini potongan dokumen yang akan dikirim ke model.")
            st.session_state["chunk_tampil"] = h["chunk"]
        elif h:
            st.markdown(f'<span class="badge b-{h["status"]}">{h["status"]}</span> &nbsp; {h["pesan"]}', unsafe_allow_html=True)
            if h["galat"]:
                st.error("Gagal validasi kode:\n\n- " + "\n- ".join(h["galat"]))
                with st.expander("Keluaran mentah model (tidak dipercaya)"):
                    st.code(h["mentah"])
            for b in h["baris"]:
                with st.container(border=True):
                    if b["status"] == "BERHASIL":
                        c1, c2, c3 = st.columns([2, 1, 1])
                        c1.markdown(f"**{b['komponen']}** · {b['parameter']}")
                        c2.metric(b["jenis_nilai"], "-" if b["nilai"] is None else f"{b['nilai']:g} {b['satuan']}")
                        c3.write(f"Rujukan: `{b['rujukan']}`")
                        if b["kondisi"]:
                            st.caption(f"Kondisi: {b['kondisi']}")
                        st.markdown(f'<div class="bukti">{b["bukti"]}</div>', unsafe_allow_html=True)
                    else:
                        st.write(b["parameter"])
                    with st.expander("JSON"):
                        st.json(b)
            st.session_state["chunk_tampil"] = h["chunk"]

            if h["divalidasi"] and h["status"] == "BERHASIL":
                st.subheader("Simpan ringkasan desain (perlu persetujuan)")
                nama = st.text_input("Nama berkas", value=f"ringkasan-{time.strftime('%Y%m%d-%H%M%S')}")
                isi = web_core.susun_ringkasan(h["q"], h["baris"])
                if st.button("Ajukan penyimpanan"):
                    if re.fullmatch(r"[\w\-]{1,60}", nama):
                        konfirmasi_simpan(nama, isi)
                    else:
                        st.error("Nama tidak sah (huruf, angka, _ dan - saja).")

        ch = st.session_state.get("chunk_tampil")
        if ch:
            st.subheader("Tabel rujukan bukti (chunk terambil)")
            st.dataframe(pd.DataFrame(ch)[["id", "komponen", "halaman", "bagian", "skor"]], width="stretch", hide_index=True)
            for c in ch:
                with st.expander(f"{c['id']} · {c['komponen']} · hal. {c['halaman']} · skor {c['skor']}"):
                    st.text(c["teks"])

# ---------------- Tab 2 ----------------
with tab2:
    st.caption("Perhitungan deterministik oleh kode, bukan model. Batas yang dibandingkan harus berasal dari datasheet.")
    a, b = st.columns(2)
    with a:
        st.subheader("Pembagi tegangan")
        vin = st.number_input("Vin (V)", value=5.0, step=0.1)
        satuan_r = st.radio("Satuan resistor", ["Ω", "kΩ"], horizontal=True)
        r1 = st.number_input(f"R1 ({satuan_r})", value=10.0, min_value=0.0)
        r2 = st.number_input(f"R2 ({satuan_r})", value=20.0, min_value=0.0)
        fak = 1000.0 if satuan_r == "kΩ" else 1.0
        r = tools.hitung_pembagi_tegangan(vin, r1 * fak, r2 * fak)
        st.metric("Vout", f"{r['vout']:.3f} V") if "vout" in r else st.error(r["error"])
        st.caption("Vout = Vin · R2 / (R1 + R2). Cek tangan: 5 V, 10 kΩ, 20 kΩ → 3,333 V.")
        st.subheader("Cek batas")
        nilai = st.number_input("Nilai rancangan", value=3.3)
        batas = st.number_input("Batas dari datasheet", value=3.6)
        jenis = st.selectbox("Jenis batas", ["abs_max", "max", "min"])
        cb = tools.cek_batas(nilai, batas, jenis)
        (st.success if cb.get("lulus") else st.error)(f"{'LULUS' if cb.get('lulus') else 'TIDAK LULUS'} · selisih {cb.get('selisih')}" if "lulus" in cb else cb["error"])
    with b:
        st.subheader("Anggaran arus (mA)")
        df = st.data_editor(pd.DataFrame({"Beban": ["MCU aktif", "Sensor"], "Arus (mA)": [80.0, 1.0]}),
                            num_rows="dynamic", width="stretch", key="arus")
        nilai_arus = [None if pd.isna(x) else x for x in df["Arus (mA)"].tolist()]
        ra = tools.hitung_anggaran_arus(nilai_arus)
        st.metric("Total", f"{ra['total']:.2f} mA") if "total" in ra else st.error(ra["error"])
        st.caption("Ada arus yang kosong → galat, bukan hasil sebagian. Bandingkan total dengan batas arus catu di datasheet.")

# ---------------- Tab 3 ----------------
with tab3:
    berkas = sorted(config.DRAF_DIR.glob("*.md"), key=lambda p: p.stat().st_mtime, reverse=True) if config.DRAF_DIR.exists() else []
    if not berkas:
        st.info("Belum ada ringkasan yang disetujui.")
    else:
        pilih_f = st.selectbox("Ringkasan tersimpan", berkas, format_func=lambda p: p.name)
        isi_f = pilih_f.read_text(encoding="utf-8")
        st.markdown(isi_f)
        st.download_button("Unduh .md", isi_f, file_name=pilih_f.name)
