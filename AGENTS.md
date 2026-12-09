# AGENTS.md — panduan untuk asisten AI dan peninjau repo

Proyek: Asisten Pemeriksa Spesifikasi dan Kompatibilitas Komponen dari Datasheet untuk Perancangan Sistem IoT
(Kapita Selekta: AI Engineering, Ganjil 2026/2027, K = 81).

## Prinsip
- Model mengusulkan, kode memeriksa, manusia menyetujui. Jangan memindahkan pemeriksaan batas, perhitungan, validasi skema, atau keputusan menolak ke model.
- Jawaban hanya dari dokumen terkurasi. Tanpa dasar → TIDAK_ADA_DI_SUMBER. Jangan jatuh ke pengetahuan umum model.
- Di luar lingkup: rangkaian tegangan jaringan atau keselamatan jiwa (DITOLAK), PCB, pengganti datasheet resmi.

## Peta repo
Aplikasi utama (TypeScript, Next.js) dan implementasi pembanding (Python) memakai logika yang sama.
- `lib/validator.ts`, `lib/schema.ts` validasi harfiah dan skema tertutup · `lib/periksa.ts` alur satu langkah · `lib/agent.ts`, `lib/agent-tools.ts`, `lib/agent-store.ts` agent berbatas dan persetujuan manusia
- `lib/guard.ts` lapis 1 (masukan, di luar lingkup, nama berkas) · `lib/tools.ts` perhitungan deterministik · `lib/rag-*.ts`, `lib/rag.ts` indeks dan retrieval · `lib/llm.ts` klien model
- `app/page.tsx` kalkulator · `app/ai/page.tsx` pemeriksa, agent, ringkasan · `app/api/{cari,periksa,agent,agent/setujui,ringkasan}` · `scripts/bangun-indeks.ts`, `scripts/uji-rag.ts`
- `lib/test-*.ts` uji (`npm run uji`, model tiruan)

Implementasi Python (CLI dan Streamlit):
- `src/schema.py` validasi harfiah dan skema tertutup · `src/pipeline.py` alur satu langkah · `src/agent.py` agen berbatas langkah
- `src/tools.py` tool dan batas kewenangan · `src/rag.py`, `src/ingest.py` retrieval · `src/evaluate.py` evaluasi dan garis dasar
- `app.py` aplikasi web Streamlit · `src/web_core.py`, `src/web_skema.py` alur dan validator skema datar untuk web
- `prompts/` prompt berversi · `docs/` rancangan, progres, guardrails, set uji, risiko · `docs/bukti/` tangkapan layar uji · `data/` daftar dokumen (PDF tidak disertakan)

## Aturan untuk siapa pun yang mengubah repo
- Jangan menulis hasil uji, prediksi, tangkapan layar, token, atau biaya yang tidak berasal dari pengukuran nyata. Kolom bukti diisi pemilik proyek.
- Jangan commit `.env`, kunci API, atau PDF datasheet.
- Setelah mengubah kode TypeScript: `npm run uji`, `npx tsc --noEmit`, dan `npm run lint` harus lolos. Setelah mengubah kode Python: `python -m pytest -q` harus lolos. Sebelum mengumpulkan: `python alat/cek_kesiapan.py`.
