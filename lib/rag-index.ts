import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG } from "./config";
import type { Chunk } from "./rag-chunk";
import { periksaIndeks, type BerkasIndeks } from "./rag-schema";

// Retrieval TF-IDF (tanpa unduhan model): unigram + bigram, sublinear tf, idf smooth, norma L2, kemiripan kosinus.
// Setara dengan (bukan identik dengan) TfidfVectorizer di src/rag.py. Metadata (komponen, dokumen, bagian)
// ikut diindeks agar chunk komponen yang salah tidak terambil. Untuk embedding semantik, ganti Pencari ini.

export interface HasilCari {
  chunk: Chunk;
  skor: number;
}

export interface Pencari {
  chunks: Chunk[];
  cari(kueri: string, topN?: number): HasilCari[];
}

function token(teks: string): string[] {
  const kata = (teks.toLowerCase().match(/[\p{L}\p{N}_.µΩ°%-]+/gu) ?? []).map((k) => k.replace(/^[.-]+|[.-]+$/g, "")).filter(Boolean);
  const out = [...kata];
  for (let i = 0; i + 1 < kata.length; i++) out.push(`${kata[i]} ${kata[i + 1]}`);
  return out;
}

const dokumenIndeks = (c: Chunk) => `${c.komponen} ${c.dokumen} ${c.bagian} ${c.teks}`;

function vektorTf(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  for (const [t, f] of tf) tf.set(t, 1 + Math.log(f)); // sublinear tf
  return tf;
}

export function pencariLeksikal(chunks: Chunk[]): Pencari {
  const n = chunks.length;
  const tfDok = chunks.map((c) => vektorTf(token(dokumenIndeks(c))));
  const df = new Map<string, number>();
  for (const tf of tfDok) for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => Math.log((1 + n) / (1 + (df.get(t) ?? 0))) + 1; // idf smooth
  const bobot = (tf: Map<string, number>) => {
    const w = new Map<string, number>();
    let norma = 0;
    for (const [t, f] of tf) {
      if (!df.has(t)) continue; // istilah di luar kosakata dibuang
      const v = f * idf(t);
      w.set(t, v);
      norma += v * v;
    }
    norma = Math.sqrt(norma);
    if (norma > 0) for (const [t, v] of w) w.set(t, v / norma);
    return w;
  };
  const mat = tfDok.map(bobot);
  return {
    chunks,
    cari(kueri, topN = CONFIG.TOP_N) {
      const q = bobot(vektorTf(token(kueri)));
      const skor = mat.map((d, i) => {
        let s = 0;
        for (const [t, v] of q) s += v * (d.get(t) ?? 0);
        return { chunk: chunks[i], skor: s };
      });
      return skor.sort((a, b) => b.skor - a.skor).slice(0, topN);
    },
  };
}

export async function simpanIndeks(dir: string, chunks: Chunk[]): Promise<void> {
  await mkdir(dir, { recursive: true });
  const isi: BerkasIndeks = { versi: 1, dibuat: new Date().toISOString(), chunks };
  await writeFile(path.join(dir, "index.json"), JSON.stringify(isi), "utf8");
}

export async function muatIndeks(dir: string): Promise<Chunk[] | null> {
  try {
    return periksaIndeks(JSON.parse(await readFile(path.join(dir, "index.json"), "utf8")));
  } catch {
    return null;
  }
}
