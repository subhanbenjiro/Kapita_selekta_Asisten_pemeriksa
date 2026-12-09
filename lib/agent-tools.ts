import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NAMA_BERKAS_RE } from "./guard";
import { susunRingkasan } from "./keluaran";
import { cekBatas, hitungAnggaranArus, hitungPembagiTegangan } from "./tools";
import { CONFIG } from "./config";
import type { Pencari } from "./rag-index";
import type { UsulanSimpan } from "./agent-store";
import type { Baris } from "./schema";

// Tool agent dan batas kewenangannya. Empat tool tidak punya efek keluar; satu-satunya efek keluar
// (menulis berkas) tidak dijalankan agent: hanya manusia lewat putuskan() di lib/agent.ts.

export const DRAF_DIR = path.join(process.cwd(), "keluaran", "draf");

export const TOOL_CARI = {
  name: "cari_datasheet",
  description: "Cari bagian dokumen. Satu komponen/parameter per kueri; untuk kompatibilitas panggil dua kali.",
  input_schema: { type: "object", properties: { kueri: { type: "string" } }, required: ["kueri"] },
};
export const TOOL_CEK = {
  name: "cek_batas",
  description: "Bandingkan nilai dengan batas yang DITEMUKAN via cari_datasheet.",
  input_schema: {
    type: "object",
    properties: { nilai: { type: "number" }, batas: { type: "number" }, jenis: { type: "string", enum: ["abs_max", "max", "min"] } },
    required: ["nilai", "batas", "jenis"],
  },
};
export const TOOL_PEMBAGI = {
  name: "hitung_pembagi_tegangan",
  description: "Vout = Vin*R2/(R1+R2).",
  input_schema: { type: "object", properties: { vin: { type: "number" }, r1: { type: "number" }, r2: { type: "number" } }, required: ["vin", "r1", "r2"] },
};
export const TOOL_ARUS = {
  name: "hitung_anggaran_arus",
  description: "Jumlahkan arus (satuan sama).",
  input_schema: { type: "object", properties: { daftar_arus: { type: "array", items: { type: "number" } } }, required: ["daftar_arus"] },
};
export const TOOL_SIMPAN = {
  name: "simpan_ringkasan_desain",
  description: "Minta penyimpanan ringkasan. HANYA bila pengguna memintanya. Tidak menulis apa pun: sistem membuat usulan dari jawaban akhir yang lolos validasi, lalu manusia menyetujui atau menolak.",
  input_schema: { type: "object", properties: {} },
};

// simpan_ringkasan_desain hanya ditawarkan kalau pengguna meminta penyimpanan (mengisi simpanSebagai).
export const toolUntuk = (bolehSimpan: boolean) => [TOOL_CARI, TOOL_CEK, TOOL_PEMBAGI, TOOL_ARUS, ...(bolehSimpan ? [TOOL_SIMPAN] : [])];

export interface KonteksTool {
  pencari?: Pencari;
  ambang: number;
  terambil: Record<string, string>;
  bolehSimpan: boolean;
  tandaiSimpan: () => void;
}

export function jalankanAgentTool(nama: string, args: Record<string, unknown>, k: KonteksTool): Record<string, unknown> {
  switch (nama) {
    case "cari_datasheet": {
      const kueri = typeof args.kueri === "string" ? args.kueri.trim() : "";
      if (!kueri) return { error: "kueri kosong" };
      if (!k.pencari) return { error: "indeks dokumen belum dibangun" };
      const hits = k.pencari.cari(kueri, CONFIG.TOP_N).filter((h) => h.skor >= k.ambang);
      if (hits.length === 0) return { error: "tidak ada chunk yang cukup mirip" };
      for (const h of hits) k.terambil[h.chunk.id] = h.chunk.teks;
      return { chunk: hits.map((h) => ({ chunk_id: h.chunk.id, komponen: h.chunk.komponen, halaman: h.chunk.halaman, bagian: h.chunk.bagian, skor: Math.round(h.skor * 1000) / 1000, teks: h.chunk.teks })) };
    }
    case "cek_batas":
      return cekBatas(args.nilai, args.batas, args.jenis);
    case "hitung_pembagi_tegangan":
      return hitungPembagiTegangan(args.vin, args.r1, args.r2);
    case "hitung_anggaran_arus":
      return hitungAnggaranArus(args.daftar_arus);
    case "simpan_ringkasan_desain":
      if (!k.bolehSimpan) return { error: "pengguna tidak meminta penyimpanan" };
      k.tandaiSimpan();
      return { ok: "usulan akan dibuat setelah jawaban akhir lolos validasi; belum ada yang ditulis" };
    default:
      return { error: `tool tidak dikenal: ${nama}` };
  }
}

// Usulan dibuat KODE dari baris yang lolos validasi. Nama berkas dari pengguna, bukan dari model.
export function buatUsulan(nama: string, pertanyaan: string, baris: Baris[]): UsulanSimpan {
  if (!NAMA_BERKAS_RE.test(nama)) throw new Error("Nama berkas tidak sah.");
  const isi = susunRingkasan(pertanyaan, baris);
  return { nama, berkas: path.posix.join("keluaran", "draf", `${nama}.md`), isi, ukuranByte: Buffer.byteLength(isi, "utf8") };
}

// Tidak menimpa: flag "wx" gagal bila berkas sudah ada.
export async function simpanKeBerkas(nama: string, isi: string, dir: string = DRAF_DIR): Promise<{ tersimpan: string } | { error: string }> {
  if (!NAMA_BERKAS_RE.test(nama)) return { error: "nama tidak sah (huruf kecil, angka, dan - saja)" };
  if (!isi.trim()) return { error: "isi kosong" };
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${nama}.md`);
  try {
    await writeFile(file, isi, { encoding: "utf8", flag: "wx" });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return { error: "berkas sudah ada; tidak menimpa" };
    return { error: "gagal menulis berkas" };
  }
  return { tersimpan: path.posix.join("keluaran", "draf", `${nama}.md`) };
}
