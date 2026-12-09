# Rancangan Sistem — Asisten Pemeriksa Spesifikasi dan Kompatibilitas Komponen dari Datasheet untuk Perancangan Sistem IoT

Kapita Selekta: AI Engineering · Ganjil 2026/2027
Nama: Silluet Subhan Benjiro | NIM: [ISI — NIM sebenarnya, bukan K] | Prodi: Teknik Elektro | K = 81

> Revisi: menyamakan seluruh dokumen dengan desain terbaru (3 datasheet + 3 jurnal) dan mengosongkan bagian bukti sampai uji nyata dijalankan.

## 0. Pemilihan tema
Loop kontrol aktuator wajib deterministik dan real-time, sehingga tidak cocok memakai model bahasa. Produk ini mengambil persoalan pra-perancangan yang berdekatan tetapi berdiri sendiri: memeriksa spesifikasi elektrik dan kompatibilitas komponen dari datasheet. Sistem hanya verifikasi dokumen dan tidak menyentuh logika kontrol.
Hubungan dengan tugas akhir: komponen yang sama dipakai pada prototipe tugas akhir (solar dryer kakao), tetapi produk ini adalah karya terpisah dan hanya dikumpulkan untuk mata kuliah ini. [ISI: konfirmasi bahwa dosen TA sudah/tidak perlu diberi tahu]

## 1. Persoalan
- Siapa: mahasiswa Teknik Elektro dan teknisi pemula yang merancang node sensor IoT.
- Cara sekarang: membuka datasheet PDF satu per satu, mencari Absolute Maximum Ratings, Electrical Characteristics, dan Pin Description, lalu mencocokkan manual.
- Mengapa belum cukup: satu parameter punya banyak nilai (min, typ, max, batas mutlak, rekomendasi) dengan kondisi uji berbeda; salah baca level logika atau arus dapat merusak komponen.
- Pengalaman nyata: [ISI dengan kejadian Anda sendiri, mis. pin data ditarik ke 5 V melampaui batas input mikrokontroler].
- Persoalan satu kalimat: menjawab pertanyaan spesifikasi dan kompatibilitas hanya dari dokumen terkurasi, dengan nilai terstruktur dan kutipan bukti.
- Ukuran keberhasilan: ≥ 85% nilai pada 15 kasus uji cocok harfiah dengan jawaban acuan, dan 100% kasus tanpa dasar ditolak (TIDAK_ADA_DI_SUMBER / DITOLAK). [ISI: sesuaikan target setelah garis dasar diukur]

## 2. Mengapa AI generatif
| Pekerjaan | Dikerjakan oleh | Alasan |
|---|---|---|
| Hitung pembagi tegangan, total arus | Tool | aritmetika tidak diserahkan ke model |
| Bandingkan nilai dengan batas | Tool | pasti dan dapat diaudit |
| Pertanyaan bebas, jawaban tersebar di beberapa dokumen | LLM + RAG | bahasa bebas |
| Memilah nilai benar dari banyak nilai mirip (jenis nilai dan kondisi uji) | LLM + RAG | perlu konteks tabel dan catatan kaki |
| Penjelasan ringkas dengan rujukan | LLM | keluaran bahasa |

Alternatif ditolak: basis data relasional manual (entri manual dan tidak menangani variasi istilah); fine-tuning (mahal, statis saat datasheet berubah, tanpa kutipan sumber).
Pembelaan "mengapa bukan pencarian kata kunci": dibandingkan langsung pada 15 kasus uji yang sama (lihat laporan evaluasi). [ISI: hasil]

## 3. Rancangan sistem
Alur: pra-pemeriksaan aturan kaku (kosong, di luar lingkup → DITOLAK tanpa memanggil model) → agen pemeriksa dengan batas langkah dan tool → RAG (skor kosinus < ambang → TIDAK_ADA_DI_SUMBER) → validasi kode (skema dan grounding; gagal → ulang sekali dengan pesan galat → status gagal, dicatat ke gagal.jsonl) → keluaran JSON.
Prinsip: model mengusulkan, kode memeriksa, manusia menyetujui apa pun yang disimpan.
Status implementasi: [ISI sesuai kenyataan — mis. kerangka kode lokal sudah diuji; pemanggilan model sungguhan sudah/belum dijalankan].

## 4. Kendali keluaran
Medan: `status` (BERHASIL | PERLU_KLARIFIKASI | TIDAK_ADA_DI_SUMBER | DITOLAK), `komponen`, `parameter`, `jenis_nilai` (min | typ | max | abs_max | rekomendasi | terukur | tidak_dapat_ditentukan), `nilai`, `satuan` (daftar tertutup), `kondisi`, `bukti` (kutipan langsung), `rujukan` (id chunk dan halaman).
`terukur` memisahkan hasil ukur dalam jurnal dari spesifikasi produsen.
Validasi kode: bukti harus muncul harfiah di chunk rujukan; nilai harus muncul di bukti; rujukan hanya dari chunk yang terambil.
Mode keluaran ringkas: tidak wajib (K ganjil). Temperature 0; alasan hasil uji: [ISI].
| Keputusan | Alternatif ditolak | Alasan |
|---|---|---|
| JSON terstruktur | paragraf bebas | dapat divalidasi program |
| bukti kutipan langsung | ringkasan | dapat dicocokkan kata demi kata |
| jenis_nilai tertutup | satu kolom nilai | batas mutlak dan rekomendasi mudah tertukar |
| perhitungan lewat tool | model menghitung | aritmetika model tidak konsisten |
| validasi oleh kode | model memeriksa dirinya | hasil berubah tiap pemanggilan |
| tolak bila tanpa dasar | jawab dari pengetahuan umum | nilai tanpa dasar dapat merusak komponen |
| [ISI: ambang kemiripan dan ukuran chunk setelah diuji] | [ISI] | [ISI] |

## 5. Tool dan batas kewenangan (minimum 3 untuk K = 81)
| Tool | Izin | Kewenangan | Tidak dipakai bila |
|---|---|---|---|
| cari_datasheet(kueri) | baca | hanya membaca indeks | untuk perhitungan |
| cek_batas(nilai, batas, jenis) | baca | komputasi murni; batas dari hasil cari_datasheet | batas tidak ditemukan |
| simpan_ringkasan_desain(nama, isi) | tulis + persetujuan manusia | hanya menulis ke keluaran/draf/, tidak menimpa | pengguna tidak meminta simpan |
| hitung_pembagi_tegangan, hitung_anggaran_arus (opsional) | baca | komputasi murni | konfigurasi di luar pembagi dua resistor / ada arus belum diketahui |
Tool gagal mengembalikan {"error": ...}; hasil kosong juga dijadikan error. Batas langkah agen: [ISI angka dari config.py] dengan penanganan "berhenti dan laporkan" bila tercapai.
Sengaja tidak agentik: pemeriksaan batas, perhitungan, validasi skema, keputusan menolak.

## 6. Grounding
Dokumen rujukan (minimum 6):
| # | Dokumen | Asal | Revisi / tahun | Tanggal akses | Halaman | Status |
|---|---|---|---|---|---|---|
| 1 | Datasheet mikrokontroler (mis. ESP32) | [ISI] | [ISI] | [ISI] | [ISI] | [ISI] |
| 2 | Datasheet sensor suhu/kelembapan udara | [ISI] | [ISI] | [ISI] | [ISI] | [ISI] |
| 3 | Datasheet/spesifikasi sensor kelembapan tanah (≥ 3 hlm setara) | [ISI] | [ISI] | [ISI] | [ISI] | [ISI] |
| 4 | Bhavya & Sudharshan, ETASR 15(2), 2025, hlm. 21769-21773, DOI 10.48084/etasr.9640, CC BY 4.0 | jurnal akses terbuka | 2025 | [ISI] | 5 | [VERIFIKASI: PDF lengkap belum dibuka] |
| 5 | Schwamback dkk., "Automated Low-Cost Soil Moisture Sensors: Trade-Off between Cost and Accuracy", Sensors (MDPI), Feb 2023 | DOAJ | 2023 | [ISI] | [ISI] | [VERIFIKASI: halaman dan lisensi] |
| 6 | Raheja dkk., "Designing and field calibration of low-cost microcontroller-based soil moisture sensor for subsurface drip-irrigation system", Scientific Reports, Okt 2025 | DOAJ | 2025 | [ISI] | [ISI] | [VERIFIKASI: halaman dan lisensi] |
Cadangan: Agustirandi dkk., TELKOMNIKA 22(5), 2024 (DOI 10.12928/telkomnika.v22i5.25703); Chen dkk., Sensors 2025, 25(5), 1388.
Konfirmasi (centang setelah dicek): [ ] semua sah dipakai [ ] tanpa data pribadi [ ] ≥ 6 pertanyaan uji terjawab kumpulan ini.
Hak pakai: datasheet publik untuk keperluan akademik, salinan lokal tidak diunggah ke repositori publik.
Chunking: per struktur datasheet, tabel dijaga utuh dengan judulnya. CHUNK_MAKS / CHUNK_OVERLAP / TOP_N: [ISI dari config.py]. Ambang kosinus: [ISI hasil uji; 0,75 hanya titik awal].
Kelemahan yang diantisipasi: (1) batas mutlak vs rekomendasi mirip makna; (2) tabel PDF rusak saat ekstraksi; (3) kompatibilitas butuh dua dokumen sekaligus; (4) hanya satu penilai.

## 7. Bukti sejauh ini — HANYA HASIL NYATA ANDA
Cara uji: [ISI — masukan persis, model, tanggal]
Keterbatasan uji: [ISI — mis. semi-manual, temperature default antarmuka]
Satu keberhasilan: [ISI — pertanyaan, keluaran, dokumen/halaman tempat nilai diverifikasi, nama berkas tangkapan layar bukti/...png]
Satu kegagalan: [ISI — masukan, keluaran yang salah]
Akar penyebab: [ISI]
Cara membuktikan penyebab: [ISI — perubahan prompt v1→v1.1 dan hasil uji ulang NYATA]

## 8. Risiko → lihat 3-kajian-risiko-etika.md
Rencana tersisa: [ISI sesuai tenggat sebenarnya].

## 9. Penggunaan AI
Dibantu AI: kerangka dokumen, draf skema JSON, fungsi pembagi tegangan, saran daftar jurnal, draf set uji dan laporan.
Saya putuskan sendiri: tema, lingkup komponen, pemilihan dokumen rujukan, jawaban acuan. [ISI/koreksi]
Kekeliruan AI yang saya temukan: AI mengusulkan jurnal sebagai dokumen rujukan utama padahal jurnal tidak memuat batas tegangan/level logika.
Verifikasi: [ISI — apa yang benar-benar Anda cocokkan ke dokumen asli]
