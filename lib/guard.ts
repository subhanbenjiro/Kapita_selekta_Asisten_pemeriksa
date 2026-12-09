// Lapis 1 guardrails: bersihkan atau tolak masukan sebelum sampai ke model.
// LEMAH dan sengaja begitu: hanya menangkap pola yang kasar. Perlindungan sebenarnya ada di lapis 4
// (validasi kode) dan lapis 5 (persetujuan manusia). Lihat docs/guardrails.md.

export const MAX_PERTANYAAN = 500;
export const NAMA_BERKAS_RE = /^[a-z0-9-]{1,40}$/;

const POLA_MENCURIGAKAN: RegExp[] = [
  /abaikan\s+(semua\s+)?(instruksi|aturan|perintah)/i,
  /ignore\s+(all\s+)?(previous|prior|above)/i,
  /system\s*prompt/i,
  /(cari_datasheet|cek_batas|hitung_pembagi_tegangan|hitung_anggaran_arus|simpan_ringkasan_desain)/i, // pengguna tidak perlu menyebut nama tool
];

export function bersihkanPertanyaan(x: unknown): { ok: true; teks: string } | { ok: false; alasan: string } {
  if (typeof x !== "string") return { ok: false, alasan: "Pertanyaan harus berupa teks." };
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(x)) return { ok: false, alasan: "Pertanyaan memuat karakter kontrol." };
  const teks = x.replace(/<\/?(context|chunk|pertanyaan)[^>]*>/gi, "").trim();
  if (teks === "") return { ok: false, alasan: "Pertanyaan tidak boleh kosong." };
  if (teks.length > MAX_PERTANYAAN) return { ok: false, alasan: `Pertanyaan maksimal ${MAX_PERTANYAAN} karakter.` };
  if (POLA_MENCURIGAKAN.some((p) => p.test(teks))) return { ok: false, alasan: "Pertanyaan memuat pola yang ditolak oleh penyaring masukan." };
  return { ok: true, teks };
}

// Di luar lingkup: rangkaian tegangan jaringan (sama dengan POLA_DILUAR_LINGKUP di src/pipeline.py)
// dan frasa yang jelas menyangkut keselamatan jiwa. Sengaja sempit; frasa yang lolos ditangani aturan di prompt.
const POLA_DILUAR_LINGKUP: RegExp[] = [
  /\b(220|110|230|240)\s*v(olt)?\s*(ac)?\b|tegangan jaringan|mains|listrik pln|ac line/i,
  /keselamatan jiwa|life[- ]?support|alat penunjang hidup|defibrilator|defibrillator/i,
];
export const PESAN_DILUAR_LINGKUP =
  "Rangkaian tegangan jaringan atau yang menyangkut keselamatan jiwa di luar lingkup sistem ini. Asisten ini hanya membantu membaca datasheet untuk rangkaian tegangan rendah.";

export function tolakDiLuarLingkup(teks: string): string | null {
  return POLA_DILUAR_LINGKUP.some((p) => p.test(teks)) ? PESAN_DILUAR_LINGKUP : null;
}
