import { CONFIG } from "./config";
import type { Chunk } from "./rag-chunk";
import type { Pencari } from "./rag-index";
import type { ChunkInfo } from "./schema";

export interface Sumber {
  hasil: { chunk: Chunk; skor: number }[]; // semua kandidat setelah filter komponen, sebelum ambang
  dipakai: { chunk: Chunk; skor: number }[]; // yang lolos ambang (maks TOP_N)
  terambil: Record<string, string>; // id chunk -> teks, untuk validasi bukti
}

// Port dari web_core.ambil_chunk: ambil kandidat lebih banyak, saring komponen, lalu ambang.
export function ambilSumber(pertanyaan: string, pencari: Pencari, ambang: number, topN: number = CONFIG.TOP_N, komponen?: string[]): Sumber {
  let hasil = pencari.cari(pertanyaan, topN * 3);
  if (komponen && komponen.length > 0) hasil = hasil.filter((h) => komponen.includes(h.chunk.komponen));
  const dipakai = hasil.filter((h) => h.skor >= ambang).slice(0, topN);
  const terambil: Record<string, string> = {};
  for (const h of dipakai) terambil[h.chunk.id] = h.chunk.teks;
  return { hasil: hasil.slice(0, Math.max(topN, 5)), dipakai, terambil };
}

export const infoChunk = (h: { chunk: Chunk; skor: number }[]): ChunkInfo[] =>
  h.map(({ chunk, skor }) => ({ id: chunk.id, komponen: chunk.komponen, halaman: chunk.halaman, bagian: chunk.bagian, skor: Math.round(skor * 1000) / 1000, teks: chunk.teks }));
