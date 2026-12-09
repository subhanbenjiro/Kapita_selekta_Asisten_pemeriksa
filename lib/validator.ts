import { JENIS_NILAI, KUNCI, SATUAN, STATUS, type Baris } from "./schema";

// Validasi oleh KODE: skema tertutup, bukti harfiah di chunk rujukan, nilai ada di bukti,
// rujukan hanya dari chunk yang terambil, dan kondisi harus kutipan dari chunk rujukan.
// Port dari src/web_skema.py.

export const KONDISI_HARFIAH = true;

export const norm = (teks: string) => (teks ?? "").replace(/\s+/g, " ").trim();

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Nilai harus muncul sebagai angka utuh di teks bukti (titik atau koma desimal dianggap sama).
export function angkaAdaDiTeks(nilai: number | null, teks: string): boolean {
  if (nilai === null) return true;
  const s = String(nilai);
  const kandidat = new Set<string>([s, s.replace(".", ","), nilai.toFixed(1), nilai.toFixed(1).replace(".", ","), nilai.toFixed(2), nilai.toFixed(2).replace(".", ",")]);
  for (const k of kandidat) {
    if (new RegExp(`(?<![\\d.,])${esc(k)}(?!\\d)`).test(teks)) return true;
  }
  return false;
}

export const idChunkDari = (rujukan: string) => (rujukan ?? "").match(/c\d{4}/g) ?? [];

const adalahObjek = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function validasiBaris(b: unknown, terambil: Record<string, string>, p: string): string[] {
  if (!adalahObjek(b)) return [`${p}: bukan objek`];
  const kunci = Object.keys(b).sort();
  if (kunci.length !== KUNCI.length || [...KUNCI].sort().some((k, i) => k !== kunci[i])) {
    return [`${p}: kunci harus persis ${JSON.stringify([...KUNCI].sort())}`];
  }
  const g: string[] = [];
  if (!(STATUS as readonly unknown[]).includes(b.status)) g.push(`${p}: status tidak sah ${JSON.stringify(b.status)}`);
  if (!(JENIS_NILAI as readonly unknown[]).includes(b.jenis_nilai)) g.push(`${p}: jenis_nilai tidak sah ${JSON.stringify(b.jenis_nilai)}`);
  if (!(SATUAN as readonly unknown[]).includes(b.satuan)) g.push(`${p}: satuan tidak sah ${JSON.stringify(b.satuan)}`);
  for (const k of ["komponen", "parameter", "bukti", "rujukan"] as const) {
    if (typeof b[k] !== "string") g.push(`${p}: ${k} harus string`);
  }
  const n = b.nilai;
  if (n !== null && (typeof n !== "number" || !Number.isFinite(n))) g.push(`${p}: nilai harus angka atau null`);
  if (b.kondisi !== null && typeof b.kondisi !== "string") g.push(`${p}: kondisi harus string atau null`);
  if (g.length > 0) return g;

  const x = b as unknown as Baris;
  if (x.status !== "BERHASIL") {
    if (x.nilai !== null) g.push(`${p}: status ${x.status} tidak boleh memuat nilai`);
    if (x.bukti.trim()) g.push(`${p}: status ${x.status} tidak boleh memuat bukti`);
    return g;
  }
  if (x.nilai === null && x.jenis_nilai !== "tidak_dapat_ditentukan") g.push(`${p}: nilai null hanya untuk jenis_nilai tidak_dapat_ditentukan`);
  const semua = idChunkDari(x.rujukan);
  const ids = semua.filter((i) => i in terambil);
  if (semua.length === 0) g.push(`${p}: rujukan tidak memuat id chunk (mis. 'c0007 hal. 12')`);
  else if (ids.length === 0) g.push(`${p}: rujukan ${JSON.stringify(x.rujukan)} bukan chunk yang terambil`);
  const bukti = norm(x.bukti);
  if (!bukti) g.push(`${p}: bukti kosong`);
  else if (ids.length > 0 && !ids.some((i) => norm(terambil[i]).includes(bukti))) g.push(`${p}: bukti tidak muncul harfiah di chunk rujukan`);
  if (bukti && x.nilai !== null && !angkaAdaDiTeks(x.nilai, bukti)) g.push(`${p}: nilai ${x.nilai} tidak muncul di bukti`);
  if (KONDISI_HARFIAH && x.kondisi && ids.length > 0) {
    const kond = norm(x.kondisi).toLowerCase();
    if (!ids.some((i) => norm(terambil[i]).toLowerCase().includes(kond))) g.push(`${p}: kondisi bukan kutipan dari chunk rujukan (dilarang menambah teks sendiri)`);
  }
  return g;
}

// Menerima satu objek atau daftar objek. Mengembalikan baris dan daftar galat (kosong = lolos).
export function validasi(keluaran: unknown, terambil: Record<string, string>): { baris: Baris[]; galat: string[] } {
  const daftar: unknown[] = Array.isArray(keluaran) ? keluaran : [keluaran];
  if (daftar.length === 0) return { baris: [], galat: ["keluaran kosong"] };
  const galat: string[] = [];
  daftar.forEach((b, i) => galat.push(...validasiBaris(b, terambil, `baris[${i}]`)));
  const status = new Set(daftar.filter(adalahObjek).map((b) => b.status));
  if (status.has("BERHASIL") && status.size > 1) galat.push("status campuran: BERHASIL tidak boleh bersama status lain");
  if ([...status].some((s) => s !== "BERHASIL") && daftar.length > 1) galat.push("status penolakan/klarifikasi harus satu objek");
  return { baris: daftar as Baris[], galat };
}
