import type { Chunk } from "./rag-chunk";

// Berkas indeks (data/indeks/index.json) diperiksa bentuknya sebelum dipakai.
export interface BerkasIndeks {
  versi: 1;
  dibuat: string;
  chunks: Chunk[];
}

export interface Konfigurasi {
  ambangSkor?: number;
}

function chunkSah(c: unknown): c is Chunk {
  if (typeof c !== "object" || c === null) return false;
  const o = c as Record<string, unknown>;
  return (
    typeof o.id === "string" && /^c\d{4,}$/.test(o.id) &&
    typeof o.komponen === "string" && typeof o.dokumen === "string" && typeof o.jenis === "string" &&
    typeof o.halaman === "number" && typeof o.bagian === "string" && typeof o.teks === "string"
  );
}

export function periksaIndeks(x: unknown): Chunk[] | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  if (o.versi !== 1 || !Array.isArray(o.chunks) || !o.chunks.every(chunkSah)) return null;
  return o.chunks as Chunk[];
}
