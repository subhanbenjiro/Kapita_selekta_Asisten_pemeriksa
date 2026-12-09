// Tool deterministik (komputasi murni). Tool gagal mengembalikan { error }, bukan hasil kosong.
export type Galat = { error: string };

function angka(x: unknown): number | null {
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "string" && x.trim() !== "") {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// 'batas' wajib berasal dari hasil cari_datasheet, bukan dari ingatan model.
export function cekBatas(nilai: unknown, batas: unknown, jenis: unknown): { lulus: boolean; selisih: number; jenis: string } | Galat {
  const n = angka(nilai);
  const b = angka(batas);
  if (n === null || b === null) return { error: "nilai/batas harus angka" };
  if (jenis !== "abs_max" && jenis !== "max" && jenis !== "min") return { error: `jenis '${String(jenis)}' tidak didukung (abs_max, max, min)` };
  const lulus = jenis === "min" ? n >= b : n <= b;
  return { lulus, selisih: Math.round((b - n) * 1e6) / 1e6, jenis };
}

// Vout = Vin * R2 / (R1 + R2)
export function hitungPembagiTegangan(vin: unknown, r1: unknown, r2: unknown): { vout: number } | Galat {
  const v = angka(vin), a = angka(r1), b = angka(r2);
  if (v === null || a === null || b === null) return { error: "vin, r1, r2 harus angka" };
  if (a + b === 0 || a < 0 || b < 0) return { error: "r1, r2 tidak valid" };
  return { vout: (v * b) / (a + b) };
}

// Ada nilai tak dikenal -> error, bukan hasil sebagian.
export function hitungAnggaranArus(daftar: unknown): { total: number } | Galat {
  if (!Array.isArray(daftar) || daftar.length === 0) return { error: "daftar kosong" };
  const nilai = daftar.map(angka);
  if (nilai.some((x) => x === null)) return { error: "ada arus yang tidak diketahui/bukan angka" };
  return { total: (nilai as number[]).reduce((s, x) => s + x, 0) };
}
