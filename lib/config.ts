// Angka di bawah adalah TITIK AWAL (sama dengan src/config.py). Putuskan nilai akhir dari hasil uji
// (`npm run uji-rag`) dan catat alasannya di docs/rancangan-sistem.md.
export const CONFIG = {
  AMBANG_SKOR: 0.15, // skala TF-IDF, BUKAN 0,75 (skala embedding)
  TOP_N: 4,
  CHUNK_MAKS: 1500, // karakter
  CHUNK_OVERLAP: 150, // karakter
  MAKS_LANGKAH_AGEN: 6, // satu langkah = satu pemanggilan model
  MAX_CALL_PER_LANGKAH: 3,
  MAX_HASIL_TOOL: 1500, // hasil tool dipotong di konteks
  RETRY_VALIDASI: 1,
  RETRY_MODEL: 1,
  MAX_TOKENS: 1000,
  TEMPERATURE: 0,
} as const;

export const MODEL_DEFAULT = "claude-sonnet-5-5";
