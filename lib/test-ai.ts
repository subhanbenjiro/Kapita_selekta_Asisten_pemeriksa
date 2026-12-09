// Uji alur /api/periksa dengan model TIRUAN. Tidak membuktikan mutu jawaban model sungguhan.
import { jawabPeriksa } from "./periksa";
import { pencariLeksikal } from "./rag-index";
import { chunkHalaman } from "./rag-chunk";
import { susunRingkasan } from "./keluaran";
import type { Balasan, ChatFn, Pesan } from "./llm";
import { cek, selesai } from "./test-util";

const item = { file: "data/pdf/a.pdf", komponen: "MCU-A", dokumen: "Datasheet fiksi", jenis: "datasheet" };
const chunks = chunkHalaman(["1 Absolute Maximum Ratings\nSupply voltage VDD -0.3 to 3.6 V\nInput voltage on any pin -0.3 to VDD+0.3 V\nStorage temperature -40 to 125 C"], item);
const pencari = pencariLeksikal(chunks);
const ID = chunks[0].id;
const baik = (o: object = {}) => JSON.stringify([{ status: "BERHASIL", komponen: "MCU-A", parameter: "Supply voltage VDD", jenis_nilai: "abs_max", nilai: 3.6, satuan: "V", kondisi: null, bukti: "Supply voltage VDD -0.3 to 3.6 V", rujukan: `${ID} hal. 1`, ...o }]);

function tiruan(jawaban: string[]) {
  const panggilan: { system: string; messages: Pesan[] }[] = [];
  const chat: ChatFn = async (system, messages) => {
    panggilan.push({ system, messages });
    const t = jawaban[Math.min(panggilan.length - 1, jawaban.length - 1)];
    return { content: [{ type: "text", text: t }], stop_reason: "end_turn" } as Balasan;
  };
  return { chat, panggilan };
}
const jalan = (pertanyaan: string, jawaban: string[], ambang = 0.15) => {
  const m = tiruan(jawaban);
  const gagal: string[][] = [];
  return jawabPeriksa({ pertanyaan, pencari, ambang, systemPrompt: "SISTEM", chat: m.chat, catatGagal: (_p, g) => { gagal.push(g); } }).then((h) => ({ h, m, gagal }));
};

(async () => {
  const q = "supply voltage VDD absolute maximum";
  let r = await jalan(q, [baik()]);
  cek("jawaban valid lolos", r.h.status === "BERHASIL" && r.h.divalidasi && r.h.baris.length === 1 && r.m.panggilan.length === 1, r.h);
  cek("pesan memuat <context> dan chunk id", r.m.panggilan[0].messages[0].content.toString().includes("<context>") && r.m.panggilan[0].messages[0].content.toString().includes(`id="${ID}"`));
  cek("pertanyaan ditandai sebagai data", r.m.panggilan[0].messages[0].content.toString().includes("Pertanyaan pengguna (data)"));
  cek("chunk terambil dikembalikan untuk ditampilkan", r.h.chunk.length > 0 && r.h.chunk[0].id === ID);

  r = await jalan(q, ["```json\n" + baik() + "\n```"]);
  cek("pagar kode ```json dibuang", r.h.status === "BERHASIL", r.h.mentah);

  r = await jalan(q, [baik({ bukti: "Catu maksimum 3,6 volt" }), baik()]);
  cek("gagal validasi -> ulang sekali -> lolos", r.h.status === "BERHASIL" && r.m.panggilan.length === 2);
  cek("ulangan memuat galat validasi", r.m.panggilan[1].messages[0].content.toString().includes("GAGAL validasi kode"));

  r = await jalan(q, ["bukan json sama sekali", baik()]);
  cek("bukan JSON -> ulang sekali -> lolos", r.h.status === "BERHASIL" && r.m.panggilan.length === 2);

  r = await jalan(q, [baik({ nilai: 9 })]);
  cek("dua kali gagal -> GAGAL_VALIDASI, tidak ada jawaban", r.h.status === "GAGAL_VALIDASI" && !r.h.divalidasi && r.h.baris.length === 0 && r.m.panggilan.length === 2, r.h);
  cek("kegagalan dicatat lewat catatGagal", r.gagal.length === 1 && r.gagal[0].length > 0);
  cek("keluaran mentah disimpan untuk diperiksa manusia", r.h.mentah.length > 0 && r.h.galat.length > 0);

  r = await jalan("Rancang catu dari 220 V AC", [baik()]);
  cek("di luar lingkup -> DITOLAK tanpa memanggil model", r.h.status === "DITOLAK" && r.m.panggilan.length === 0, r.h);

  r = await jalan("harga kamera mirrorless diskon", [baik()]);
  cek("tanpa chunk di atas ambang -> TIDAK_ADA_DI_SUMBER tanpa model", r.h.status === "TIDAK_ADA_DI_SUMBER" && r.m.panggilan.length === 0, r.h);

  r = await jalan(q, [JSON.stringify([{ status: "PERLU_KLARIFIKASI", komponen: "", parameter: "Sebutkan komponen", jenis_nilai: "tidak_dapat_ditentukan", nilai: null, satuan: "lainnya", kondisi: null, bukti: "", rujukan: "" }])]);
  cek("PERLU_KLARIFIKASI dari model lolos bila tanpa nilai/bukti", r.h.status === "PERLU_KLARIFIKASI" && r.h.divalidasi, r.h);

  const ring = susunRingkasan("pertanyaan uji", JSON.parse(baik()));
  cek("ringkasan: memuat tabel, bukti harfiah, dan peringatan verifikasi", ring.includes("| Komponen |") && ring.includes("Supply voltage VDD") && ring.includes("Verifikasi ke datasheet resmi"));

  selesai("test-ai");
})();
