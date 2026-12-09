# Rancangan Agent: Asisten Datasheet IoT

Draf awal untuk Minggu 10 sampai 11. Tanda **[ISI]** berarti bagian yang hanya bisa kamu lengkapi dari hasil uji dengan model sungguhan atau dari keputusanmu sendiri. Kode agent ada di `lib/agent.ts`, `lib/agent-tools.ts`, dan `lib/agent-store.ts` (aplikasi web); versi Python di `src/agent.py` lebih sederhana dan perbedaannya dicatat di `docs/guardrails.md`. Jawaban di bagian 1 adalah usulan yang disusun dari kode, bukan jawaban final: baca, ubah kalau tidak sesuai, dan pastikan kamu bisa mempertahankannya.

## 1. Empat pertanyaan sebelum menjadikannya agent

1. **Apakah urutan langkahnya tidak bisa ditentukan di awal?** Sebagian. Untuk satu pertanyaan spesifikasi, alurnya tetap (retrieval, model, validasi) dan sudah dikerjakan `lib/periksa.ts` tanpa agent. Agent dipakai untuk tugas majemuk, mis. kompatibilitas dua komponen: jumlah pencarian (satu per komponen) dan perlu tidaknya `cek_batas` atau perhitungan bergantung pada pertanyaan. Bagian agentic-nya sempit.
2. **Berapa biaya terburuk kalau agent berputar sampai batas langkah?** Satu tugas maksimal 6 panggilan model (`MAKS_LANGKAH_AGEN = 6`), tiap jawaban dibatasi 1000 token (`MAX_TOKENS`), jadi batas atas keluaran 6 × 1.000 = 6.000 token. Token masuk bertambah tiap langkah karena riwayat ikut dikirim; hasil tool dipotong 1500 karakter (`MAX_HASIL_TOOL`) agar konteks tidak membesar tanpa batas. Biaya nyata belum diukur: **[ISI dari `catatan-pemakaian.csv`]**.
3. **Kalau agent mengambil langkah yang salah, apa akibatnya dan bisakah dibatalkan?** Empat tool (`cari_datasheet`, `cek_batas`, `hitung_pembagi_tegangan`, `hitung_anggaran_arus`) tidak punya efek keluar, jadi langkah salah hanya membuang satu langkah. Efek keluar satu-satunya, menulis berkas, tidak dilakukan agent sama sekali: hanya manusia lewat `putuskan()`.
4. **Bagaimana menguji sesuatu yang langkahnya berbeda tiap kali?** Alur dan batasnya diuji dengan model tiruan berskrip (`lib/test-agent.ts`, 40 uji: batas langkah, batas tool, tool gagal, persetujuan, tidak menimpa). Perilaku model sungguhan diuji dengan menjalankan tugas yang sama tiga kali dan mencatat perbedaan urutan langkahnya: **[ISI hasilnya]**.

## 2. Pola orkestrasi

Satu agent dengan loop berbatas (`runAgent` di `lib/agent.ts`). Bukan multi-agent: tidak ada bukti bahwa satu agent dengan tool yang baik tidak cukup, dan multi-agent menambah biaya dan menyulitkan pelacakan masalah.

## 3. Tool dan batas aksesnya

Jumlah minimum untuk K = 81 adalah 3 tool. Ada lima di sini: empat yang dipanggil bebas, satu yang hanya meminta penyimpanan.

| Tool | Fungsi | Batas akses (dipasang di kode, `lib/agent-tools.ts` dan `lib/tools.ts`) |
|---|---|---|
| `cari_datasheet` | Mencari chunk yang mirip dengan kueri | Hanya membaca indeks. Kueri kosong → error. Hanya chunk dengan skor ≥ ambang. Tidak ada hasil → error, bukan "aman". Chunk yang dikembalikan dicatat sebagai satu-satunya sumber bukti yang sah untuk validasi akhir. |
| `cek_batas` | Membandingkan nilai dengan batas (`abs_max`, `max`, `min`) | Komputasi murni. Nilai non-angka atau jenis lain → error. Batas harus dari hasil `cari_datasheet` (aturan di deskripsi tool, belum dipaksa kode). |
| `hitung_pembagi_tegangan` | Vout = Vin · R2 / (R1 + R2) | Komputasi murni. R negatif, R1 + R2 = 0, atau bukan angka → error. |
| `hitung_anggaran_arus` | Menjumlahkan arus | Komputasi murni. Daftar kosong atau ada nilai bukan angka → error, bukan hasil sebagian. |
| `simpan_ringkasan_desain` | Meminta penyimpanan ringkasan | **Tidak menulis apa pun.** Hanya ditawarkan bila pengguna mengisi nama berkas (dari pengguna, bukan dari model). Hanya menandai permintaan; usulan dibuat KODE dari baris yang lolos validasi, dan hanya bila jawaban akhir berstatus BERHASIL. |

Batas per langkah: maksimal 3 panggilan tool (`MAX_CALL_PER_LANGKAH`); sisanya dijawab error dan dicatat di trace.

## 4. State tugas (di luar percakapan)

Disimpan sebagai berkas JSON di `data/tugas/<id>.json` (`fileStore` di `lib/agent-store.ts`; ditulis ke berkas sementara lalu diganti agar tidak setengah tertulis). Isinya: permintaan, status, nomor langkah, chunk terambil (untuk validasi bukti), jawaban tervalidasi atau galatnya, usulan simpan, dan trace tiap langkah (model, tool, tool gagal, guardrail, sistem, manusia). `GET /api/agent?id=...` membacanya; ID divalidasi `^[a-z0-9-]{8,40}$`. Berkas ini tidak masuk Git.

## 5. Batas langkah dan kegagalan

- **Batas langkah:** 6 panggilan model. Bila tercapai, status `batas_langkah`, tidak ada tindakan dijalankan setelahnya.
- **Tool gagal:** hasil `{"error": ...}` dikirim ke model dengan `is_error: true` dan dicatat sebagai `tool_gagal`; model memutuskan langkah berikutnya. Tidak ada percobaan ulang otomatis.
- **Model gagal (galat API):** dicoba ulang sekali; bila tetap gagal, status `gagal` dan tidak ada tindakan dijalankan.
- **Jawaban akhir gagal validasi:** diminta memperbaiki satu kali (galat validasi dikirim balik); bila tetap gagal, status `gagal`, galatnya disimpan, dan tidak ada baris yang ditampilkan sebagai benar.
- **Di luar lingkup:** permintaan tegangan jaringan atau keselamatan jiwa ditolak sebelum model dipanggil (0 langkah).

## 6. Human-in-the-loop

Titik persetujuan: penulisan berkas ringkasan. Menulis ke disk tidak bisa dibatalkan otomatis. Alurnya:

1. Pengguna mengisi nama berkas; model (bila perlu) memanggil `simpan_ringkasan_desain`.
2. Setelah jawaban akhir lolos validasi dan berstatus BERHASIL, status tugas menjadi `menunggu_persetujuan`. Antarmuka menampilkan jalur berkas, ukuran, dan isi lengkap, dengan tombol "Setujui & simpan" dan "Tolak". Belum ada berkas ditulis.
3. `/api/agent/setujui` memanggil `putuskan()`. Saat setuju, nama dan isi dibangun ULANG dari baris tervalidasi (bukan dari usulan tersimpan), lalu ditulis dengan flag `wx` sehingga tidak menimpa. Berkas sudah ada → 409 dan tugas tetap menunggu.
4. Tolak → status `ditolak`, tidak ada berkas. Persetujuan kedua pada tugas yang sudah diputuskan → 409.

## 7. Bagian yang sengaja tidak agentic

- **Pemeriksaan batas dan perhitungan** dilakukan tool (kode), bukan model.
- **Validasi skema dan bukti harfiah** dilakukan kode (`lib/validator.ts`). Klaim model bahwa jawabannya berdasar dokumen tidak dipercaya.
- **Keputusan menolak** (tegangan jaringan, tanpa dasar) dilakukan kode pada semua jalur web. Pada jalur Python agent, penolakan tegangan jaringan baru berada di prompt (celah di `docs/guardrails.md`).
- **Isi ringkasan yang disimpan** dibuat kode, bukan model.
- **Keputusan menyimpan** ada di manusia.

## 8. Yang harus kamu kumpulkan dari uji nyata

- Tiga trace lengkap: satu tugas berhasil, satu gagal, satu mencapai batas langkah. **[ISI: salin dari tab Agent (bagian Trace) atau `data/tugas/<id>.json`]**
- Tantangan wajib Minggu 11: satu tugas yang gagal, diperbaiki hanya dengan mengubah deskripsi tool atau prompt (`prompts/agent-v1.md`), tanpa menambah tool. Sertakan hasil sebelum dan sesudah. **[ISI]**
