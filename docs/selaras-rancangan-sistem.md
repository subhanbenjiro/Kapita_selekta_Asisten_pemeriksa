# Keselarasan kode dengan rancangan-sistem.md

Acuan: `docs/rancangan-sistem.md` (revisi terbaru; masih memuat bagian `[ISI]`). Kolom kanan menunjukkan di mana bagian itu ada di kode: aplikasi web TypeScript (utama) dan, bila ada, padanan Python.

| Rancangan | Di kode |
|---|---|
| Bagian 3: pra-pemeriksaan aturan kaku (kosong, di luar lingkup → tanpa model) | `tolakDiLuarLingkup` di `lib/guard.ts`, dipakai `lib/periksa.ts` dan `lib/agent.ts`; Python: `pra_periksa` di `src/pipeline.py` |
| Bagian 3 dan 6: RAG, skor di bawah ambang → `TIDAK_ADA_DI_SUMBER` | `pencariLeksikal` di `lib/rag-index.ts`, `ambilSumber` di `lib/rag.ts`, ambang di `lib/config.ts` (dapat diganti `data/indeks/konfigurasi.json`); Python: `src/rag.py` |
| Bagian 3 dan 4: validasi kode, ulang sekali, lalu gagal | `RETRY_VALIDASI = 1` di `lib/config.ts`; loop di `jawabPeriksa` (`lib/periksa.ts`); kegagalan dicatat ke `gagal.jsonl`; Python: `src/pipeline.py`, `src/web_core.py` |
| Bagian 4: medan `status`, `komponen`, `parameter`, `jenis_nilai`, `nilai`, `satuan`, `kondisi`, `bukti`, `rujukan` | `STATUS`, `JENIS_NILAI`, `SATUAN`, `KUNCI` di `lib/schema.ts` (bentuk datar); Python: bentuk bersarang di `src/schema.py` dan datar di `src/web_skema.py` |
| Bagian 4: bukti harus muncul harfiah di chunk rujukan, nilai harus ada di bukti, rujukan hanya dari chunk terambil | `lib/validator.ts` (`validasi`, `norm`, `angkaAdaDiTeks`); diuji di `lib/test.ts`; Python: `src/schema.py`, `tests/` |
| Bagian 4: `terukur` memisahkan hasil ukur jurnal dari spesifikasi produsen | `JENIS_NILAI` di `lib/schema.ts`; aturan 4 di `prompts/sistem-web-v1.md` dan `prompts/agent-v1.md` |
| Bagian 4: temperature 0 | `TEMPERATURE = 0` di `lib/config.ts`, dipakai `lib/llm.ts`; Python: `src/config.py`, `src/llm.py` |
| Bagian 5: tool `cari_datasheet`, `cek_batas`, `simpan_ringkasan_desain` (+ dua tool hitung opsional) | `lib/tools.ts` dan `lib/agent-tools.ts` (skema tool untuk model); Python: `src/tools.py`, `src/agent.py` |
| Bagian 5: batas langkah agen | `MAKS_LANGKAH_AGEN = 6` di `lib/config.ts`, dipakai `runAgent` di `lib/agent.ts`; Python: `src/agent.py` |
| Bagian 5: tool gagal → error, hasil kosong juga error | `lib/tools.ts` (diuji `lib/test-tools.ts`, `lib/test-agent.ts`); Python: `test_tool_error_bukan_hasil_kosong` |
| Bagian 5: `simpan_ringkasan_desain` hanya menulis ke `keluaran/draf/`, tidak menimpa, persetujuan manusia | `buatUsulan`, `simpanKeBerkas` (`lib/agent-tools.ts`), `putuskan` (`lib/agent.ts`), `/api/agent/setujui`, dialog di `app/ai/page.tsx`; Python: `tools.simpan_ringkasan_desain`, `app.py` |
| Bagian 6: chunking per struktur datasheet, tabel dijaga utuh | `chunkHalaman` di `lib/rag-chunk.ts`, `scripts/bangun-indeks.ts`; `CHUNK_MAKS = 1500`, `CHUNK_OVERLAP = 150`, `TOP_N = 4` di `lib/config.ts`; Python: `src/ingest.py` |
| Bagian 6: metadata chunk (komponen, halaman, bagian) | `lib/rag-chunk.ts`, diindeks bersama teks di `lib/rag-index.ts`; Python: `src/ingest.py`, `src/rag.py` |
| Bagian 6: daftar enam dokumen | `data/manifest.json`, `data/DAFTAR-DOKUMEN.md` (tiga datasheet masih `[ISI]`) |

## Yang berbeda dari rancangan atau belum ada

1. **Ambang.** (Versi TypeScript memakai TF-IDF setara, bukan identik, dengan scikit-learn, jadi angka 0,15 harus dikalibrasi ulang pada indeks nyata.) Rancangan menyebut 0,75 hanya sebagai titik awal; kode memakai `AMBANG_SKOR = 0.15` karena retrieval TF-IDF memakai skala berbeda dari embedding. Nilai akhir belum dikalibrasi (`[ISI]` di rancangan bagian 4 dan 6).
2. **Dua bentuk keluaran.** Alur CLI (`src/pipeline.py`, `src/schema.py`) memakai objek `{"status", "pesan", "hasil": [...]}`. Alur web (`src/web_core.py`, `src/web_skema.py`) memakai daftar objek datar, satu per nilai, dan `rujukan` berupa teks ("c0007 hal. 12"). Rancangan bagian 4 menggambarkan satu bentuk; sebutkan dua bentuk ini di laporan akhir.
3. **Status `GAGAL_VALIDASI`.** Dipakai kode setelah validasi gagal dan batas langkah tercapai, tetapi tidak ada di daftar empat status pada rancangan bagian 4.
4. **Penolakan di jalur agent.** Rancangan bagian 3 menaruh pra-pemeriksaan sebelum agen. Versi web memasangnya (`runAgent`); versi Python belum (`jalankan_agen`, lihat `docs/guardrails.md` bagian 2).
5. **Mode keluaran ringkas** tidak wajib untuk K ganjil dan tidak diimplementasikan.
6. **Rancangan bagian 7 (bukti)** masih kosong sampai ada uji nyata.
