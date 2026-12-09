import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG } from "./config";
import { muatIndeks, pencariLeksikal, type Pencari } from "./rag-index";

export interface Siap {
  pencari: Pencari;
  ambang: number;
  jumlahChunk: number;
}

export async function siapkanPencari(dataDir: string = path.join(process.cwd(), "data")): Promise<Siap | null> {
  const dir = path.join(dataDir, "indeks");
  const chunks = await muatIndeks(dir);
  if (!chunks || chunks.length === 0) return null;
  let konf: { ambangSkor?: number } = {};
  try { konf = JSON.parse(await readFile(path.join(dir, "konfigurasi.json"), "utf8")); } catch { /* pakai nilai awal */ }
  const ambang = Number(process.env.RAG_AMBANG ?? konf.ambangSkor ?? CONFIG.AMBANG_SKOR);
  return { pencari: pencariLeksikal(chunks), ambang, jumlahChunk: chunks.length };
}

// Dipakai bersama oleh /api/cari, /api/periksa, dan /api/agent. Hanya hasil yang berhasil dimuat yang disimpan,
// jadi indeks yang baru dibangun terbaca tanpa menjalankan ulang server. Mengembalikan null kalau indeks belum ada.
let tersimpan: Siap | null = null;
export async function pencariBersama(): Promise<Siap | null> {
  if (tersimpan) return tersimpan;
  try { tersimpan = await siapkanPencari(); } catch { tersimpan = null; }
  return tersimpan;
}
