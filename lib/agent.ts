import { CONFIG } from "./config";
import { buatUsulan, jalankanAgentTool, simpanKeBerkas, toolUntuk, DRAF_DIR } from "./agent-tools";
import { ID_RE, newId, type Store, type TaskState, type TraceEntry } from "./agent-store";
import { PESAN_DILUAR_LINGKUP, tolakDiLuarLingkup } from "./guard";
import { barisStatus, parseJson } from "./keluaran";
import { teksDari, type Blok, type ChatFn, type Pesan } from "./llm";
import type { Pencari } from "./rag-index";
import { validasi } from "./validator";

// Agent berbatas: satu loop, satu langkah = satu pemanggilan model. Model mengusulkan, kode memeriksa, manusia menyetujui.

export interface AgentOpts {
  permintaan: string;
  systemPrompt: string;
  chat: ChatFn;
  store: Store;
  simpanSebagai?: string;
  maxLangkah?: number;
  id?: string;
  pencari?: Pencari; // tanpa pencari (indeks belum dibangun): cari_datasheet mengembalikan galat
  ambang?: number;
}

const potong = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);

export function ringkasPersetujuan(u: NonNullable<TaskState["usulanSimpan"]>): string {
  return `Agent mengusulkan menulis berkas ${u.berkas} (${u.ukuranByte} byte). Berkas ini belum ada dan tidak akan menimpa berkas lain. Belum ada yang ditulis. Tinjau isinya lalu setujui atau tolak.`;
}

export async function runAgent(o: AgentOpts): Promise<TaskState> {
  const max = o.maxLangkah ?? CONFIG.MAKS_LANGKAH_AGEN;
  const state: TaskState = {
    id: o.id ?? newId(), dibuat: new Date().toISOString(), permintaan: o.permintaan, status: "berjalan", langkah: 0, maxLangkah: max,
    pesan: "", chunkTerambil: {}, simpanSebagai: o.simpanSebagai, simpanDiminta: false, trace: [],
  };
  const catat = (jenis: TraceEntry["jenis"], ringkas: string) =>
    state.trace.push({ langkah: state.langkah, waktu: new Date().toISOString(), jenis, ringkas: potong(ringkas, 300) });
  const akhiri = async (status: TaskState["status"], pesan: string) => {
    state.status = status; state.pesan = pesan; catat("sistem", `${status}: ${pesan}`);
    await o.store.save(state);
    return state;
  };

  // Lapis 1 (kode): penolakan di luar lingkup sebelum model dipanggil, sama seperti jalur /api/periksa.
  const tolak = tolakDiLuarLingkup(o.permintaan);
  if (tolak) {
    catat("guardrail", "Permintaan di luar lingkup; ditolak sebelum model dipanggil.");
    state.baris = [barisStatus("DITOLAK", PESAN_DILUAR_LINGKUP)];
    return akhiri("selesai", `Agent tidak menjawab: ${tolak}`);
  }

  const bolehSimpan = Boolean(o.simpanSebagai);
  const tools = toolUntuk(bolehSimpan);
  const konteks = { pencari: o.pencari, ambang: o.ambang ?? CONFIG.AMBANG_SKOR, terambil: state.chunkTerambil, bolehSimpan, tandaiSimpan: () => { state.simpanDiminta = true; } };
  const pesan: Pesan[] = [{ role: "user", content: `<permintaan>\n${o.permintaan}\n</permintaan>` }];
  let sudahPerbaiki = false;

  while (state.langkah < max) {
    state.langkah++;
    let r;
    try {
      let err: unknown;
      for (let i = 0; i <= CONFIG.RETRY_MODEL && !r; i++) {
        try { r = await o.chat(o.systemPrompt, pesan, tools, `agen-${state.langkah}`); } catch (e) { err = e; }
      }
      if (!r) throw err;
    } catch {
      return akhiri("gagal", "Pemanggilan model gagal; tugas dihentikan. Tidak ada tindakan yang dijalankan.");
    }
    catat("model", r.stop_reason === "tool_use" ? "meminta tool" : "jawaban");

    if (r.stop_reason !== "tool_use") {
      const teks = teksDari(r);
      state.mentah = teks;
      let galat: string[];
      let baris: ReturnType<typeof validasi>["baris"] = [];
      try {
        const v = validasi(parseJson(teks), state.chunkTerambil);
        baris = v.baris; galat = v.galat;
      } catch (e) {
        galat = [`bukan JSON valid: ${(e as Error).message}`];
      }
      if (galat.length === 0) {
        state.baris = baris; state.galat = undefined;
        if (state.simpanDiminta && o.simpanSebagai && baris[0]?.status === "BERHASIL") {
          state.usulanSimpan = buatUsulan(o.simpanSebagai, o.permintaan, baris);
          catat("sistem", `usulan simpan dibuat: ${state.usulanSimpan.berkas}`);
          return akhiri("menunggu_persetujuan", ringkasPersetujuan(state.usulanSimpan));
        }
        return akhiri("selesai", "Jawaban lolos validasi kode.");
      }
      catat("guardrail", `validasi gagal: ${galat.join("; ")}`);
      if (!sudahPerbaiki && state.langkah < max) {
        sudahPerbaiki = true; // diminta memperbaiki satu kali
        pesan.push({ role: "assistant", content: r.content });
        pesan.push({ role: "user", content: `Jawaban sebelumnya GAGAL validasi kode:\n- ${galat.join("\n- ")}\nPerbaiki dan keluarkan HANYA JSON.` });
        continue;
      }
      state.galat = galat;
      return akhiri("gagal", "Jawaban akhir gagal validasi kode; tidak ada jawaban yang ditampilkan sebagai benar.");
    }

    // Pemanggilan tool: maksimal MAX_CALL_PER_LANGKAH per langkah, sisanya ditolak dan dicatat.
    pesan.push({ role: "assistant", content: r.content });
    const hasilTool: Blok[] = [];
    let n = 0;
    for (const b of r.content) {
      if (b.type !== "tool_use") continue;
      n++;
      let out: Record<string, unknown>;
      if (n > CONFIG.MAX_CALL_PER_LANGKAH) {
        out = { error: `melebihi batas ${CONFIG.MAX_CALL_PER_LANGKAH} panggilan tool per langkah` };
        catat("guardrail", `panggilan ke-${n} (${b.name}) ditolak`);
      } else {
        out = jalankanAgentTool(b.name, b.input ?? {}, konteks);
        catat("error" in out ? "tool_gagal" : "tool", `${b.name}: ${potong(JSON.stringify(out), 200)}`);
      }
      hasilTool.push({ type: "tool_result", tool_use_id: b.id, content: potong(JSON.stringify(out), CONFIG.MAX_HASIL_TOOL), is_error: "error" in out });
    }
    pesan.push({ role: "user", content: hasilTool });
    await o.store.save(state);
  }
  return akhiri("batas_langkah", `Agent berhenti: batas ${max} langkah tercapai sebelum ada jawaban akhir. Tidak ada tindakan yang dijalankan.`);
}

// Keputusan manusia atas usulan penyimpanan.
export async function putuskan(store: Store, id: string, keputusan: "setuju" | "tolak", draftDir: string = DRAF_DIR): Promise<{ status: number; state?: TaskState; galat?: string }> {
  if (!ID_RE.test(id)) return { status: 400, galat: "ID tugas tidak valid." };
  const state = await store.load(id);
  if (!state) return { status: 404, galat: "Tugas tidak ditemukan." };
  if (state.status !== "menunggu_persetujuan" || !state.usulanSimpan || !state.baris) {
    return { status: 409, galat: `Tugas tidak menunggu persetujuan (status: ${state.status}).` };
  }
  const catat = (ringkas: string) => state.trace.push({ langkah: state.langkah, waktu: new Date().toISOString(), jenis: "manusia", ringkas });
  if (keputusan === "tolak") {
    state.status = "ditolak"; state.pesan = "Penyimpanan ditolak manusia. Tidak ada berkas ditulis."; catat("tolak");
    await store.save(state);
    return { status: 200, state };
  }
  // Periksa ulang saat setuju: nama dan isi dibangun lagi dari baris tervalidasi, tidak dari usulan yang tersimpan.
  let usulan;
  try { usulan = buatUsulan(state.usulanSimpan.nama, state.permintaan, state.baris); } catch { return { status: 400, galat: "Nama berkas tidak sah." }; }
  const r = await simpanKeBerkas(usulan.nama, usulan.isi, draftDir);
  if ("error" in r) {
    state.pesan = `Gagal menyimpan: ${r.error}. Tugas tetap menunggu persetujuan.`; catat(`setuju, gagal: ${r.error}`);
    await store.save(state);
    return { status: 409, state, galat: r.error };
  }
  state.status = "disimpan"; state.pesan = `Tersimpan: ${r.tersimpan}`; catat(`setuju: ${r.tersimpan}`);
  await store.save(state);
  return { status: 200, state };
}
