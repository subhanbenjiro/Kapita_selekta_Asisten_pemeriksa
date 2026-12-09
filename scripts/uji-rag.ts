// Bantu menentukan AMBANG_SKOR dari data: cetak skor teratas tiap pertanyaan di data/set-uji.csv.
// Dipakai:  npm run uji-rag   (setelah npm run indeks dan set-uji.csv terisi)
// Pilih ambang DI ANTARA skor terendah pertanyaan yang ADA jawabannya dan skor tertinggi yang TIDAK ADA,
// lalu tulis di data/indeks/konfigurasi.json: {"ambangSkor": 0.xx} dan catat di docs/rancangan-sistem.md.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { muatIndeks, pencariLeksikal } from "../lib/rag-index";

function barisCsv(l: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (const ch of l) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

async function main() {
  const chunks = await muatIndeks(path.join(process.cwd(), "data", "indeks"));
  if (!chunks) { console.log("Indeks belum ada. Jalankan: npm run indeks"); process.exit(1); }
  const pencari = pencariLeksikal(chunks);
  const baris = (await readFile(path.join(process.cwd(), "data", "set-uji.csv"), "utf8")).split(/\r?\n/).slice(1).filter(Boolean).map(barisCsv);
  const ada: number[] = [], tidak: number[] = [];
  for (const [id, kategori, pertanyaan, harapan] of baris) {
    if (!pertanyaan) { console.log(`#${id}: pertanyaan kosong, dilewati`); continue; }
    const top = pencari.cari(pertanyaan, 1)[0];
    const skor = top ? top.skor : 0;
    console.log(`#${id} [${kategori}] ${harapan} skor teratas ${skor.toFixed(3)} (${top?.chunk.id ?? "-"})`);
    (harapan === "BERHASIL" ? ada : tidak).push(skor);
  }
  if (ada.length && tidak.length) {
    console.log(`\nSkor terendah yang ADA jawabannya: ${Math.min(...ada).toFixed(3)}; tertinggi yang TIDAK ADA: ${Math.max(...tidak).toFixed(3)}`);
    console.log(Math.min(...ada) > Math.max(...tidak) ? "Ambang dapat dipasang di antara keduanya." : "Skor tumpang tindih: ambang tunggal tidak memisahkan semua kasus (catat sebagai keterbatasan).");
  }
}

main();
