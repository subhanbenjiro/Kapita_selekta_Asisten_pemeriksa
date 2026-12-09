import { CONFIG } from "./config";
import { tolakDiLuarLingkup } from "./guard";
import { barisStatus, hasil, parseJson } from "./keluaran";
import { teksDari, type ChatFn } from "./llm";
import { ambilSumber, infoChunk } from "./rag";
import type { Pencari } from "./rag-index";
import type { ChunkInfo, HasilPeriksa } from "./schema";
import { validasi } from "./validator";

// Alur satu langkah: pra-periksa -> retrieval + ambang -> model -> validasi kode -> ulang 1x -> gagal.
// Port dari src/web_core.py. Model mengusulkan, kode memeriksa.

export interface PeriksaOpts {
  pertanyaan: string;
  pencari: Pencari;
  ambang: number;
  systemPrompt: string;
  chat: ChatFn;
  komponen?: string[];
  catatGagal?: (pertanyaan: string, galat: string[], mentah: string) => void | Promise<void>;
}

export function bangunPesan(pertanyaan: string, chunk: ChunkInfo[], galat?: string[]): string {
  const ctx = chunk.map((c) => `<chunk id="${c.id}" komponen="${c.komponen}" halaman="${c.halaman}">\n${c.teks}\n</chunk>`).join("\n");
  let isi = `<context>\n${ctx}\n</context>\n\nPertanyaan pengguna (data):\n${pertanyaan}`;
  if (galat && galat.length > 0) isi += `\n\nJawaban sebelumnya GAGAL validasi kode:\n- ${galat.join("\n- ")}\nPerbaiki dan keluarkan HANYA JSON.`;
  return isi;
}

export async function jawabPeriksa(o: PeriksaOpts): Promise<HasilPeriksa> {
  const tolak = tolakDiLuarLingkup(o.pertanyaan);
  if (tolak) return hasil([barisStatus("DITOLAK", tolak)], tolak);

  const sumber = ambilSumber(o.pertanyaan, o.pencari, o.ambang, CONFIG.TOP_N, o.komponen);
  if (sumber.dipakai.length === 0) {
    const p = "Tidak ada bagian dokumen yang cukup relevan.";
    return hasil([barisStatus("TIDAK_ADA_DI_SUMBER", p)], p);
  }
  const chunk = infoChunk(sumber.dipakai);

  let galat: string[] | undefined;
  let mentah = "";
  for (let i = 0; i <= CONFIG.RETRY_VALIDASI; i++) {
    const r = await o.chat(o.systemPrompt, [{ role: "user", content: bangunPesan(o.pertanyaan, chunk, galat) }], [], "periksa");
    mentah = teksDari(r);
    let keluaran: unknown;
    try {
      keluaran = parseJson(mentah);
    } catch (e) {
      galat = [`bukan JSON valid: ${(e as Error).message}`];
      continue;
    }
    const v = validasi(keluaran, sumber.terambil);
    if (v.galat.length === 0) return hasil(v.baris, "Lolos validasi kode.", { chunk, mentah });
    galat = v.galat;
  }
  await o.catatGagal?.(o.pertanyaan, galat ?? [], mentah);
  return hasil([], "Keluaran model gagal validasi; tidak ada jawaban yang ditampilkan sebagai benar.", { galat, chunk, mentah, divalidasi: false });
}
