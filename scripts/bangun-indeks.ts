// Bangun indeks dari data/manifest.json -> data/indeks/index.json.
// Dipakai:  npm run indeks
// Berkas di manifest boleh .pdf (diekstrak dengan pdf-parse) atau .txt (satu halaman per blok yang dipisah baris "\f" atau "----").
// Mengabaikan entri yang masih berisi placeholder [ISI]. Berkas PDF tidak ikut ke Git.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chunkHalaman, type Chunk, type ItemManifest } from "../lib/rag-chunk";
import { simpanIndeks } from "../lib/rag-index";

const ROOT = process.cwd();

async function halamanDari(file: string): Promise<string[]> {
  const buf = await readFile(file);
  if (file.toLowerCase().endsWith(".pdf")) {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buf) });
    try {
      const r = await parser.getText();
      return r.pages.map((p) => p.text);
    } finally {
      await parser.destroy();
    }
  }
  return buf.toString("utf8").split(/\f|\n-{4,}\n/);
}

async function main() {
  const manifest = JSON.parse(await readFile(path.join(ROOT, "data", "manifest.json"), "utf8")) as ItemManifest[];
  const chunks: Chunk[] = [];
  for (const item of manifest) {
    if (JSON.stringify(item).includes("[ISI")) {
      console.log(`lewati (masih placeholder): ${item.file}`);
      continue;
    }
    try {
      const halaman = await halamanDari(path.join(ROOT, item.file));
      const c = chunkHalaman(halaman, item, chunks.length);
      console.log(`${item.file}: ${halaman.length} halaman, ${c.length} chunk`);
      chunks.push(...c);
    } catch (e) {
      console.log(`GAGAL ${item.file}: ${(e as Error).message}`);
    }
  }
  if (chunks.length === 0) {
    console.log("Tidak ada chunk. Isi data/manifest.json dan taruh dokumen di data/pdf/.");
    process.exit(1);
  }
  await simpanIndeks(path.join(ROOT, "data", "indeks"), chunks);
  console.log(`${chunks.length} chunk diindeks ke data/indeks/index.json`);
}

main();
