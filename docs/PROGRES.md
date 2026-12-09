# Laporan Progres — Asisten Datasheet IoT

Status per 6 Desember 2026. Penyusun: Silluet Subhan Benjiro (NIM [ISI]). Mata kuliah Kapita Selekta: AI Engineering, K = 81.

Dokumen ini ditulis apa adanya: yang selesai disertai buktinya, yang belum disertai penyebabnya. Persentase resmi tidak dihitung di sini karena bobot penilaian ditentukan dosen.

## Ringkasan

Kode semua lapisan sudah ada dalam dua implementasi dan teruji dengan model tiruan: aplikasi web Next.js (154 uji, tipe, lint, dan build bersih) dan versi Python (23 uji). Yang belum ada: pemanggilan model sungguhan, indeks dari enam dokumen rujukan, evaluasi 15 kasus, dan angka biaya. Folder `docs/bukti/` masih kosong.

## Status per bagian

Ubah menjadi `[x]` hanya bila benar-benar selesai (`alat/cek_kesiapan.py` membaca berkas ini).

- [ ] Rancangan sistem (`docs/rancangan-sistem.md`): masih ada `[ISI]` (pengalaman nyata, target, ambang, bukti)
- [ ] Prompt v1 dan v1.1 diuji (`docs/bukti/`): v1 ada, v1.1 belum dibuat
- [x] Skema JSON tertutup dan validasi harfiah (`lib/validator.ts`, `src/web_skema.py`): 27 uji validator web dan 23 uji Python lulus
- [ ] 6 dokumen rujukan dicatat (`data/DAFTAR-DOKUMEN.md`): tiga datasheet masih `[ISI]`
- [ ] RAG dan penolakan tanpa dasar: kode ada dan teruji dengan tiruan; ekstraksi dan indeks dicoba pada satu PDF fiktif, belum pada datasheet nyata
- [ ] Aplikasi web Next.js (`app/`): build lulus dan semua rute API dicoba dengan model tiruan; belum dicoba di browser dan belum dengan model sungguhan. Streamlit (`app.py`) belum dicoba dengan indeks nyata
- [ ] Tool: `cari_datasheet`, `cek_batas`, `simpan_ringkasan_desain` (persetujuan manusia): kode dan 40 uji agent ada; belum dicoba lewat model sungguhan
- [ ] Set uji 15 kasus dan laporan evaluasi (`docs/set-uji-dan-evaluasi.md`): 14 dari 15 pertanyaan di `data/set-uji.csv` masih kosong
- [ ] Biaya, kajian risiko, pernyataan etis (`docs/kajian-risiko-etika.md`): kerangka ada; kolom bukti dan biaya `[ISI]`
- [ ] CI GitHub Actions: berkas `.github/workflows/test.yml` (job web dan Python) ada; belum pernah dijalankan di GitHub

## Yang sudah terbukti

- `npm run uji`: 154 lulus (6 berkas di `lib/test*.ts`); `npx tsc --noEmit`, `npm run lint`, dan `npm run build` bersih. Tanpa kunci API.
- `python -m pytest -q`: 23 lulus (13 di `tests/test_lokal.py`, 10 di `tests/test_web.py`).
- Pra-pemeriksaan menolak kueri tegangan jaringan dan kueri kosong sebelum model dipanggil, serta tanpa chunk di atas ambang tidak jatuh ke model (diuji dengan model tiruan).

## Temuan dari uji dengan model sungguhan

[ISI: belum ada uji dengan model sungguhan. Tulis di sini temuan nyata, mis. satu keberhasilan, satu kegagalan, dan penyebabnya.]

## Yang belum dikerjakan dan penyebabnya

| Bagian | Penyebab |
|---|---|
| Unduh 6 dokumen, isi `manifest.json`, jalankan `npm run indeks` | [ISI] |
| Kalibrasi `AMBANG_SKOR`, `CHUNK_MAKS`, `TOP_N` dengan `npm run uji-rag` dari skor kasus ada dan tidak ada | Butuh indeks nyata dan set uji terisi |
| Uji prompt v1 dengan prediksi dulu, lalu v1.1 | Butuh indeks dan kunci API |
| Trace agen (berhasil, gagal, mencapai batas langkah) di `docs/rancangan-agent.md` | Butuh model sungguhan |
| Uji serangan di `docs/guardrails.md` bagian 3 dan 4 | Butuh model sungguhan |
| Evaluasi 15 kasus vs garis dasar kata kunci | Butuh set uji terisi |
| Catatan proses Minggu 15 (`docs/catatan-proses-minggu-15.md`) dan slide (`docs/slide.md`) | Bergantung pada hasil uji |

## Keterbatasan yang diketahui

- Retrieval memakai TF-IDF, bukan embedding.
- Ambang 0,15 belum dikalibrasi.
- Pra-pemeriksaan masukan sudah dipasang di jalur agent web; di jalur Python belum (lihat `docs/guardrails.md` bagian 2).
- Aplikasi web belum dicoba di browser (tampilan, tombol, alur klik) dan tidak punya autentikasi.
- Satu penilai dan n = 15, jadi evaluasi kasar.

## Cara melihat hasilnya

```bash
npm run uji && npm run build
npm run dev          # aplikasi web
python -m pytest -q
python alat/cek_kesiapan.py
```
