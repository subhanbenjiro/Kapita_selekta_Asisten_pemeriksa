import { CONFIG } from "./config";

// Teks dokumen -> chunk. Tabel dijaga utuh sedapat mungkin: pemisahan di judul bagian, bukan di tengah blok angka.
// Port dari src/ingest.py.

export interface ItemManifest {
  file: string;
  komponen: string;
  dokumen: string;
  jenis: string;
}

export interface Chunk {
  id: string;
  komponen: string;
  dokumen: string;
  jenis: string;
  halaman: number;
  bagian: string;
  teks: string;
}

const HEADING = /^\s*(\d+(\.\d+)*\s+[A-Z][^\n]{3,80}|[A-Z][A-Z \-/&]{6,60})\s*$/;

export function potong(teks: string, maks: number = CONFIG.CHUNK_MAKS, overlap: number = CONFIG.CHUNK_OVERLAP): string[] {
  if (teks.length <= maks) return [teks];
  const out: string[] = [];
  for (let i = 0; i < teks.length; i += maks - overlap) out.push(teks.slice(i, i + maks));
  return out;
}

// halaman: teks per halaman (indeks 0 = halaman 1). mulaiId: nomor chunk pertama.
export function chunkHalaman(halaman: string[], item: ItemManifest, mulaiId = 0): Chunk[] {
  const hasil: Chunk[] = [];
  let n = mulaiId;
  halaman.forEach((teks, idx) => {
    let bagian = "(awal halaman)";
    let buf: string[] = [];
    const blok: [string, string][] = [];
    for (const baris of (teks ?? "").split(/\r?\n/)) {
      if (HEADING.test(baris) && buf.length > 0) {
        blok.push([bagian, buf.join("\n")]);
        buf = [];
      }
      if (HEADING.test(baris)) bagian = baris.trim();
      buf.push(baris);
    }
    if (buf.length > 0) blok.push([bagian, buf.join("\n")]);
    for (const [bag, isi] of blok) {
      if (isi.trim().length < 30) continue;
      for (const bt of potong(isi)) {
        hasil.push({ id: `c${String(n).padStart(4, "0")}`, komponen: item.komponen, dokumen: item.dokumen, jenis: item.jenis, halaman: idx + 1, bagian: bag, teks: bt });
        n++;
      }
    }
  });
  return hasil;
}
