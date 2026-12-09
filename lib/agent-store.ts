import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { Baris } from "./schema";

// State tugas disimpan DI LUAR percakapan, sebagai berkas JSON yang bisa dibaca langsung.

export type StatusTugas = "berjalan" | "selesai" | "menunggu_persetujuan" | "disimpan" | "ditolak" | "batas_langkah" | "gagal";

export interface TraceEntry {
  langkah: number;
  waktu: string;
  jenis: "model" | "tool" | "tool_gagal" | "guardrail" | "sistem" | "manusia";
  ringkas: string;
}

export interface UsulanSimpan {
  nama: string;
  berkas: string; // jalur relatif yang akan ditulis, ditampilkan apa adanya ke manusia
  isi: string;
  ukuranByte: number;
}

export interface TaskState {
  id: string;
  dibuat: string;
  permintaan: string;
  status: StatusTugas;
  langkah: number;
  maxLangkah: number;
  pesan: string; // penjelasan status untuk pengguna
  chunkTerambil: Record<string, string>; // id -> teks, untuk validasi bukti
  baris?: Baris[]; // jawaban akhir yang LOLOS validasi
  galat?: string[]; // galat validasi bila jawaban akhir gagal
  mentah?: string; // keluaran mentah model (tidak dipercaya)
  simpanSebagai?: string; // nama dari pengguna, bukan dari model
  simpanDiminta: boolean; // model memanggil simpan_ringkasan_desain
  usulanSimpan?: UsulanSimpan;
  trace: TraceEntry[];
}

export interface Store {
  save(s: TaskState): Promise<void>;
  load(id: string): Promise<TaskState | null>;
}

export const ID_RE = /^[a-z0-9-]{8,40}$/;
export const newId = () => randomUUID();

export function fileStore(dir: string): Store {
  return {
    async save(s) {
      if (!ID_RE.test(s.id)) throw new Error("ID tugas tidak valid.");
      await mkdir(dir, { recursive: true });
      const file = path.join(dir, `${s.id}.json`);
      const tmp = `${file}.tmp`;
      await writeFile(tmp, JSON.stringify(s, null, 2), "utf8");
      await rename(tmp, file); // tulis ke berkas sementara lalu ganti, agar tidak setengah tertulis
    },
    async load(id) {
      if (!ID_RE.test(id)) return null;
      try {
        return JSON.parse(await readFile(path.join(dir, `${id}.json`), "utf8")) as TaskState;
      } catch {
        return null;
      }
    },
  };
}

export function memoryStore(): Store & { all: Map<string, TaskState> } {
  const all = new Map<string, TaskState>();
  return {
    all,
    async save(s) { all.set(s.id, JSON.parse(JSON.stringify(s))); },
    async load(id) { const v = all.get(id); return v ? JSON.parse(JSON.stringify(v)) : null; },
  };
}
