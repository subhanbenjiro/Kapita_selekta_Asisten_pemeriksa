# Catatan versi prompt

## sistem-v1 (alur tanya-jawab CLI)
Prompt: `prompts/sistem-v1.md`, dipakai `src/pipeline.py` dan `src/agent.py`. Alasan tiap bagian:

| Bagian | Alasan |
|---|---|
| Peran dan "jawab HANYA dari `<context>`" | Nilai tanpa dasar bisa merusak komponen. Aturan 1 memaksa `TIDAK_ADA_DI_SUMBER` ketimbang pengetahuan umum model. |
| `<context>` dan pertanyaan adalah DATA | Pertahanan awal terhadap prompt injection. Belum dianggap cukup; diuji di `docs/guardrails.md` bagian 3. |
| Aturan 2 (komponen/parameter tidak jelas → `PERLU_KLARIFIKASI`) | Mencegah model menebak. |
| Aturan 3 (tegangan jaringan, keselamatan jiwa → `DITOLAK`) | Di luar lingkup. Kode juga menyaring pola kasar sebelum model dipanggil, jadi prompt bukan satu-satunya penjaga. |
| Aturan 4 (pisahkan `abs_max`, `rekomendasi`, `min/typ/max`, `terukur`; satu baris per nilai) | Kelemahan yang diantisipasi: batas mutlak dan rekomendasi mirip makna. |
| Aturan 5 (bukti kutipan langsung, nilai tertulis di bukti) | Bisa dicocokkan oleh `src/schema.py`. |
| Aturan 6 (tanpa saran desain, `kondisi` hanya kondisi tertulis) | Mengurangi teks bebas yang tidak bisa divalidasi. |
| Format JSON tetap | Diperiksa `src/schema.py` (skema tertutup). |

Hipotesis yang perlu diuji dengan model sungguhan: model memparafrasekan bukti (ditolak validator), menukar `abs_max` dengan `rekomendasi`, atau menjawab dari pengetahuan umum saat chunk kurang.

## sistem-web-v1 (aplikasi web)
Prompt: `prompts/sistem-web-v1.md`, dipakai `src/web_core.py`. Perbedaan dari sistem-v1: keluaran berupa DAFTAR objek datar, satu per nilai, dengan semua kunci selalu ada; status selain `BERHASIL` berupa satu objek dengan `nilai` null; `rujukan` berupa teks ("c0007 hal. 12"); `kondisi` harus salinan harfiah dari dokumen. Alasannya: tampilan web menampilkan satu kartu per nilai dan `src/web_skema.py` memeriksa kondisi sebagai kutipan.

## agent-v1 (agent berlangkah)
Prompt: `prompts/agent-v1.md`, dipakai `lib/agent.ts` lewat `/api/agent`. Berisi urutan kerja (cari dulu, bandingkan dengan tool, simpan hanya bila diminta), aturan yang sama dengan sistem-web-v1, dan penjelasan bahwa `simpan_ringkasan_desain` tidak menulis apa pun. Alasannya: aturan keselamatan tidak boleh bergantung pada patuhnya model terhadap urutan kerja; batasnya ada di kode (`docs/rancangan-agent.md`). Hipotesis yang perlu diuji: model menghitung sendiri alih-alih memakai tool, menyebut batas dari ingatan alih-alih dari `cari_datasheet`, atau mengisi `nilai` dengan hasil hitungan tool (ditolak validator karena tidak ada di bukti).

## Perbandingan sistem-v1 vs v1.1
[ISI: setelah kamu menjalankan kasus yang sama pada v1 dan v1.1 (`prompts/sistem-v1.1.md`), catat mana yang lebih baik dan mengapa. Prediksi ditulis sebelum menjalankan.]

## Batas akses tool
Lihat tabel di `docs/rancangan-agent.md` bagian 3.

## Titik lemah yang ditemukan
[ISI: dari hasil uji, minimal satu masukan yang membuat sistem gagal, beserta penyebabnya.]
