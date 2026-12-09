# Asisten Pemeriksa Spesifikasi dan Kompatibilitas Komponen dari Datasheet untuk Perancangan Sistem IoT

[![Uji otomatis](https://github.com/subhanbenjiro/Kapita_selekta_Asisten_pemeriksa/actions/workflows/test.yml/badge.svg)](https://github.com/subhanbenjiro/Kapita_selekta_Asisten_pemeriksa/actions/workflows/test.yml)

Aplikasi untuk membantu mahasiswa Teknik Elektro dan teknisi pemula membaca datasheet saat merancang node sensor IoT. Pengguna mengajukan pertanyaan spesifikasi atau kompatibilitas, sistem mengambil potongan dokumen yang relevan, model menyusun jawaban JSON terstruktur, lalu **kode** memeriksa bahwa setiap nilai punya kutipan bukti harfiah dari dokumen. Tanpa dasar di dokumen, sistem menolak menjawab.

> **Sistem ini bantuan baca, bukan pengganti datasheet resmi.** Tidak boleh dipakai sebagai satu-satunya dasar rancangan rangkaian tegangan jaringan atau yang menyangkut keselamatan jiwa; permintaan seperti itu ditolak.

## Identitas

| | |
|---|---|
| Mata kuliah | Kapita Selekta: AI Engineering (2 SKS), Ganjil 2026/2027 |
| Institusi | Institut Teknologi Kalimantan (ITK), Teknik Elektro |
| Penyusun | Silluet Subhan Benjiro (NIM [ISI]) |
| Kode peserta | K = 81 (min. 6 dokumen rujukan, min. 15 kasus uji, min. 3 tool, mode output ringkas tidak wajib) |

## Isi sistem

Aplikasi utama adalah aplikasi web Next.js (TypeScript). Implementasi Python (CLI dan Streamlit) memuat logika yang sama dan tetap ada sebagai pembanding.

| Lapisan | Fungsi | Berkas utama (web) | Padanan Python |
|---|---|---|---|
| 1. Validasi keluaran | Skema JSON tertutup, bukti harus muncul harfiah di chunk rujukan, nilai harus ada di bukti, kondisi harus kutipan, rujukan hanya dari chunk terambil | `lib/schema.ts`, `lib/validator.ts` | `src/schema.py`, `src/web_skema.py` |
| 2. Alur tanya-jawab | Pra-pemeriksaan (tegangan jaringan atau keselamatan jiwa → DITOLAK tanpa model), retrieval dengan ambang, model, validasi kode, ulang sekali, lalu `GAGAL_VALIDASI` | `lib/guard.ts`, `lib/periksa.ts`, `app/api/periksa`, `prompts/` | `src/pipeline.py`, `src/web_core.py` |
| 3. RAG | PDF/teks → chunk (bagian dijaga utuh), TF-IDF dengan metadata komponen, penolakan bila skor di bawah ambang | `lib/rag-chunk.ts`, `lib/rag-index.ts`, `lib/rag.ts`, `lib/rag-muat.ts`, `scripts/bangun-indeks.ts`, `app/api/cari` | `src/ingest.py`, `src/rag.py` |
| 4. Agent | Loop berbatas 6 langkah, maks 3 tool per langkah, hasil tool dipotong, state tugas di berkas JSON, 5 tool berbatas kewenangan, persetujuan manusia sebelum menulis berkas | `lib/agent.ts`, `lib/agent-tools.ts`, `lib/agent-store.ts`, `app/api/agent`, `docs/rancangan-agent.md` | `src/agent.py`, `src/tools.py` |
| 5. Antarmuka | Kalkulator rangkaian, pemeriksa, agent, daftar ringkasan tersimpan | `app/page.tsx`, `app/ai/page.tsx`, `app/BarisKartu.tsx` | `app.py`, `src/main.py` |
| 6. Evaluasi | Set uji 15 kasus, penentuan ambang dari data, catatan token dan biaya | `data/set-uji.csv`, `scripts/uji-rag.ts`, `lib/llm.ts` | `src/evaluate.py` |

Keselarasan kode dengan dokumen rancangan UTS: `docs/selaras-rancangan-sistem.md`. Batas akses dan celah yang diketahui: `docs/guardrails.md`. Status pekerjaan: `docs/PROGRES.md`.

## Menjalankan

### Aplikasi web (utama)

```bash
npm install
cp .env.example .env.local     # isi ANTHROPIC_API_KEY sendiri; JANGAN di-commit
npm run uji                    # 6 berkas uji logika, model tiruan, tanpa biaya
# taruh PDF di data/pdf/, isi data/manifest.json (contoh: data/manifest.example.json)
npm run indeks                 # dokumen -> data/indeks/index.json
npm run uji-rag                # skor tiap pertanyaan di data/set-uji.csv, untuk menentukan ambang
npm run dev                    # http://localhost:3000  (kalkulator) dan /ai (pemeriksa, agent)
```

Tanpa `ANTHROPIC_API_KEY`, kalkulator dan tab "Cari di dokumen" tetap jalan; tab Periksa dan Agent mengembalikan 503 dengan pesan yang jelas. Ambang dapat diganti lewat `data/indeks/konfigurasi.json` (`{"ambangSkor": 0.2}`) atau `RAG_AMBANG`.

### Implementasi Python (pembanding)

```bash
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m pytest -q
python -m src.main ingest | tanya "..." | agen "..." | evaluasi
streamlit run app.py
python alat/cek_kesiapan.py          # periksa sebelum kumpul
```

Urutan mengerjakan lengkap: `docs/LANGKAH-LANGKAH.md`. Cara push: `docs/PUSH-KE-GITHUB.md`. Peta kode: `AGENTS.md`.

## Cara uji dan hasilnya

### Uji otomatis aplikasi web (tanpa kunci model)

Dijalankan pada salinan repo ini dengan `npm run uji`, `npx tsc --noEmit`, `npm run lint`, dan `npm run build`: **154 lulus, 0 gagal**; tipe, lint, dan build bersih.

| Berkas | Yang diuji | Jumlah uji |
|---|---|---|
| `lib/test.ts` | Validator: kunci tertutup, enum, bukti harfiah, nilai ada di bukti, rujukan hanya chunk terambil, kondisi kutipan, status campuran | 27 |
| `lib/test-tools.ts` | Pembagi tegangan (cek tangan 3,333 V), cek batas, anggaran arus; galat bukan hasil kosong | 17 |
| `lib/test-tolak.ts` | Penyaring masukan, pola di luar lingkup, injeksi kasar, nama berkas; satu celah yang diketahui diuji eksplisit | 34 |
| `lib/test-rag.ts` | Chunking, TF-IDF, ambang, filter komponen, validasi berkas indeks | 21 |
| `lib/test-ai.ts` | Alur periksa dengan model tiruan: lolos, ulang sekali, gagal validasi, tanpa model untuk DITOLAK dan tanpa dasar | 15 |
| `lib/test-agent.ts` | Agent: batas langkah, batas tool per langkah, tool gagal, persetujuan manusia, tidak menimpa berkas, nama dan ID berbahaya | 40 |

Selain itu satu uji manual ujung ke ujung pada salinan sementara: PDF fiktif dibuat dengan LibreOffice, diindeks dengan `npm run indeks` (3 chunk), `npm run build` lulus, lalu semua rute API dicoba dengan server model tiruan: Cari, Periksa, DITOLAK tanpa model, agent hingga menunggu persetujuan, berkas baru ditulis hanya setelah "setuju", persetujuan kedua dan nama yang sudah ada → 409, nama berbahaya → 400. Ini juga tidak memakai model sungguhan.

### Uji implementasi Python

`python -m pytest -q`: **23 lulus, 0 gagal** (`tests/test_lokal.py` 13, `tests/test_web.py` 10).

Semua uji memakai model tiruan, jadi **tidak membuktikan mutu jawaban model sungguhan**.

### Uji dengan model sungguhan dan evaluasi 15 kasus

[ISI: tanggal, model, hasil. Sampai bagian ini diisi, belum ada bukti di `docs/bukti/` dan belum ada `hasil/evaluasi-*.csv`.]

## Batasan dan ketidakpastian

**Belum diverifikasi**
- Pemanggilan model sungguhan (aplikasi web dan Python), agent dengan model sungguhan, dan evaluasi 15 kasus belum dijalankan (belum ada bukti). Lihat `docs/PROGRES.md`.
- Enam dokumen rujukan belum semuanya dicatat: tiga datasheet masih `[ISI]` di `data/DAFTAR-DOKUMEN.md`; halaman dan lisensi tiga jurnal belum diverifikasi.
- `AMBANG_SKOR = 0.15` di `src/config.py` adalah titik awal pada skala TF-IDF, bukan hasil kalibrasi. Ukuran chunk (1500 karakter, tumpang tindih 150) dan `TOP_N = 4` juga titik awal.

**Batasan produk**
- Retrieval memakai TF-IDF (tanpa embedding; versi TypeScript setara, bukan identik dengan scikit-learn, skornya belum dibandingkan satu per satu), sehingga pertanyaan dengan istilah berbeda dari dokumen bisa tidak terambil.
- Tabel PDF dapat rusak saat ekstraksi (kolom menyatu). Ekstraksi `pdf-parse` baru dicoba pada satu PDF teks fiktif berhalaman satu, bukan datasheet nyata.
- Kompatibilitas butuh dua dokumen sekaligus dan menjadi bagian terlemah menurut rancangan.
- Pra-pemeriksaan di luar lingkup hanya mengenali pola kasar (220/110/230/240 V AC, "mains", "tegangan jaringan", "listrik PLN", "AC line"). Daftar lengkap celah: `docs/guardrails.md` bagian 2.
- Aplikasi web belum punya autentikasi atau pembatasan laju: cukup untuk dipakai lokal, tidak untuk diterbitkan terbuka.
- Evaluasi memakai satu penilai dan 15 kasus, jadi persentasenya kasar.

## Sumber

Daftar dokumen: `data/DAFTAR-DOKUMEN.md`. Berkas PDF tidak disertakan di repo.
