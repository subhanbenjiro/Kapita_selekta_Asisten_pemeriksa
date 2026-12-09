# Langkah mengerjakan AI-nya (urut)

## 0. Persiapan (15 menit)
```
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env     # lalu isi ANTHROPIC_API_KEY sendiri. JANGAN di-commit, JANGAN dikirim ke siapa pun
python -m pytest -q      # 13 uji logika lokal harus lolos (tanpa model, tanpa biaya)
```

## 1. Dokumen (1 jam)
1. Unduh 6 PDF ke `data/pdf/`.
2. Isi `data/manifest.json` (file, komponen, dokumen, jenis) dan `data/DAFTAR-DOKUMEN.md`.
3. `python -m src.main ingest`  → jumlah chunk tercetak.
4. Periksa hasil ekstraksi: buka `index/index.pkl` lewat Python atau cetak beberapa chunk dan bandingkan dengan PDF.
   Jika tabel rusak (kolom menyatu), catat. Itu temuan sah untuk bagian Kelemahan dan laporan.

## 2. Prompt v1 dan uji awal (1-2 jam) — ATURAN: prediksi dulu
1. `prompts/sistem-v1.md` adalah draf prompt. Baca, ubah bila perlu, dan catat alasan tiap aturan.
2. Tulis prediksi Anda (di catatan proses) untuk 6 pertanyaan SEBELUM menjalankan.
3. Jalankan: `python -m src.main tanya "pertanyaan Anda"`, simpan tangkapan layar ke `docs/bukti/`.
4. Temukan satu keberhasilan, satu kegagalan. Selidiki penyebabnya (lihat chunk yang terambil, `gagal.jsonl`).
5. Perbaiki prompt/ambang → simpan sebagai `prompts/sistem-v1.1.md` → uji ulang kasus yang sama → catat hasil nyata.

## 3. Tentukan ambang dan ukuran chunk dari data (30 menit)
`AMBANG_SKOR` di `src/config.py` bukan 0,75 (itu skala embedding; di sini TF-IDF). Cetak skor untuk pertanyaan yang ADA jawabannya
dan yang TIDAK ADA, lalu pilih ambang di antara keduanya. Catat angkanya sebagai keputusan rancangan di `docs/rancangan-sistem.md`.

## 4. Agen (1 jam)
`python -m src.main agen "Apakah keluaran sensor A aman ke input mikrokontroler B? Simpan ringkasannya."`
Periksa: dua kali cari_datasheet, cek_batas dipakai, permintaan persetujuan muncul sebelum menyimpan, batas langkah bekerja.

## 5. Evaluasi 15 kasus (2 jam)
1. Isi `data/set-uji.csv` (pertanyaan dan jawaban acuan dari datasheet asli, catat halaman).
2. `python -m src.main evaluasi` → skor sistem vs garis dasar kata kunci + CSV rincian di `hasil/`.
3. Salin angka ke `docs/set-uji-dan-evaluasi.md`. Analisis tiap kegagalan.
4. Token/biaya terukur otomatis di `catatan-pemakaian.csv` → isi bagian biaya di `docs/kajian-risiko-etika.md`.

## 6. Kumpulkan
Centang status di README sesuai kenyataan, lalu push bertahap (lihat docs/PUSH-KE-GITHUB.md).

## 7. Aplikasi web (opsional untuk demo)
`streamlit run app.py` setelah `ingest`. Tab 1 pemeriksa (tanpa kunci API hanya menampilkan chunk terambil), Tab 2 kalkulator, Tab 3 daftar ringkasan yang sudah Anda setujui.
Geser slider ambang di sidebar untuk menentukan `AMBANG_SKOR`, lalu catat nilai akhirnya di config dan rancangan. Antarmuka tidak dinilai; jangan habiskan waktu di sini sebelum uji dan evaluasi selesai.
