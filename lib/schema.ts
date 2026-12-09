// Skema keluaran TERTUTUP. Diperiksa oleh KODE (lib/validator.ts), bukan oleh model.
export const STATUS = ["BERHASIL", "PERLU_KLARIFIKASI", "TIDAK_ADA_DI_SUMBER", "DITOLAK"] as const;
export const JENIS_NILAI = ["min", "typ", "max", "abs_max", "rekomendasi", "terukur", "tidak_dapat_ditentukan"] as const;
export const SATUAN = ["V", "mV", "A", "mA", "µA", "W", "mW", "Hz", "kHz", "MHz", "°C", "Ω", "kΩ", "ms", "µs", "%", "lainnya"] as const;
export const KUNCI = ["status", "komponen", "parameter", "jenis_nilai", "nilai", "satuan", "kondisi", "bukti", "rujukan"] as const;

export type Status = (typeof STATUS)[number];
export type JenisNilai = (typeof JENIS_NILAI)[number];
export type Satuan = (typeof SATUAN)[number];

// Satu objek per nilai (bentuk datar, sama dengan src/web_skema.py).
export interface Baris {
  status: Status;
  komponen: string;
  parameter: string; // untuk status selain BERHASIL: penjelasan singkat
  jenis_nilai: JenisNilai;
  nilai: number | null;
  satuan: Satuan;
  kondisi: string | null;
  bukti: string; // kutipan harfiah dari chunk rujukan
  rujukan: string; // mis. "c0007 hal. 12"
}

export interface ChunkInfo {
  id: string;
  komponen: string;
  halaman: number;
  bagian: string;
  skor: number;
  teks: string;
}

// Hasil satu pemeriksaan (dipakai /api/periksa dan jawaban akhir agent).
export interface HasilPeriksa {
  status: Status | "GAGAL_VALIDASI";
  pesan: string;
  baris: Baris[];
  galat: string[];
  chunk: ChunkInfo[];
  mentah: string;
  divalidasi: boolean;
}
