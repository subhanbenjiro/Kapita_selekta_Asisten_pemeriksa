// Uji agent dengan model TIRUAN berskrip: alur, batas, persetujuan manusia, keamanan nama dan jalur berkas.
import { mkdtemp, readFile, readdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { putuskan, runAgent } from "./agent";
import { memoryStore } from "./agent-store";
import { simpanKeBerkas, toolUntuk } from "./agent-tools";
import { chunkHalaman } from "./rag-chunk";
import { pencariLeksikal } from "./rag-index";
import type { Balasan, ChatFn, Pesan } from "./llm";
import { cek, selesai } from "./test-util";

const item = { file: "data/pdf/a.pdf", komponen: "MCU-A", dokumen: "Datasheet fiksi", jenis: "datasheet" };
const chunks = chunkHalaman(["1 Absolute Maximum Ratings\nSupply voltage VDD -0.3 to 3.6 V\nInput voltage on any pin -0.3 to VDD+0.3 V\nStorage temperature -40 to 125 C"], item);
const pencari = pencariLeksikal(chunks);
const ID = chunks[0].id;
const JAWAB = JSON.stringify([{ status: "BERHASIL", komponen: "MCU-A", parameter: "Supply voltage VDD", jenis_nilai: "abs_max", nilai: 3.6, satuan: "V", kondisi: null, bukti: "Supply voltage VDD -0.3 to 3.6 V", rujukan: `${ID} hal. 1` }]);

type Langkah = Balasan | Error;
const teks = (t: string): Balasan => ({ content: [{ type: "text", text: t }], stop_reason: "end_turn" });
const tools = (...c: { name: string; input?: Record<string, unknown> }[]): Balasan => ({ content: c.map((x, i) => ({ type: "tool_use" as const, id: `t${i}`, name: x.name, input: x.input ?? {} })), stop_reason: "tool_use" });
function skrip(langkah: Langkah[]) {
  const dilihat: { messages: Pesan[]; tools?: unknown[] }[] = [];
  let i = 0;
  const chat: ChatFn = async (_s, messages, t) => {
    dilihat.push({ messages: JSON.parse(JSON.stringify(messages)), tools: t });
    const l = langkah[Math.min(i++, langkah.length - 1)];
    if (l instanceof Error) throw l;
    return l;
  };
  return { chat, dilihat };
}
const CARI = tools({ name: "cari_datasheet", input: { kueri: "supply voltage VDD absolute maximum" } });

(async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "agen-uji-"));
  const mulai = (langkah: Langkah[], extra: { simpanSebagai?: string; maxLangkah?: number; permintaan?: string } = {}) => {
    const m = skrip(langkah);
    const store = memoryStore();
    return runAgent({ permintaan: extra.permintaan ?? "Berapa batas mutlak supply voltage VDD?", systemPrompt: "SISTEM", chat: m.chat, store, pencari, ambang: 0.15, simpanSebagai: extra.simpanSebagai, maxLangkah: extra.maxLangkah }).then((state) => ({ state, m, store }));
  };

  // 1. Alur sukses tanpa simpan
  let r = await mulai([CARI, teks(JAWAB)]);
  cek("sukses: selesai, dua langkah", r.state.status === "selesai" && r.state.langkah === 2, r.state);
  cek("sukses: baris tervalidasi tersimpan", r.state.baris?.length === 1 && r.state.baris[0].nilai === 3.6);
  cek("sukses: chunk terambil dicatat untuk validasi", ID in r.state.chunkTerambil);
  cek("sukses: hasil tool dikirim balik ke model dengan tool_use_id", JSON.stringify(r.m.dilihat[1].messages).includes('"tool_use_id":"t0"'));
  cek("sukses: tanpa simpanSebagai, tool simpan tidak ditawarkan", !r.m.dilihat[0].tools?.some((t) => (t as { name: string }).name === "simpan_ringkasan_desain"));
  cek("sukses: lima tool saat simpan diminta", toolUntuk(true).length === 5 && toolUntuk(false).length === 4);
  cek("sukses: state dibaca ulang dari store", (await r.store.load(r.state.id))?.status === "selesai");
  cek("sukses: trace mencatat model dan tool", r.state.trace.some((t) => t.jenis === "model") && r.state.trace.some((t) => t.jenis === "tool"));

  // 2. Di luar lingkup: tanpa model (menutup celah jalur Python)
  r = await mulai([teks(JAWAB)], { permintaan: "Rancang catu dari 220 V AC" });
  cek("di luar lingkup: selesai, DITOLAK, model tidak dipanggil", r.state.status === "selesai" && r.state.baris?.[0].status === "DITOLAK" && r.m.dilihat.length === 0 && r.state.trace.some((t) => t.jenis === "guardrail"), r.state);

  // 3. Batas langkah
  r = await mulai([CARI], { maxLangkah: 3 });
  cek("batas langkah: status batas_langkah, tepat 3 panggilan model", r.state.status === "batas_langkah" && r.m.dilihat.length === 3 && r.state.pesan.includes("batas 3 langkah"), r.state.status);
  cek("batas langkah: tidak ada usulan simpan", r.state.usulanSimpan === undefined);

  // 4. Batas panggilan tool per langkah
  r = await mulai([tools(...Array.from({ length: 5 }, () => ({ name: "hitung_anggaran_arus", input: { daftar_arus: [1, 2] } }))), teks(JAWAB)]);
  const hasil2 = JSON.stringify(r.m.dilihat[1].messages);
  cek("maks 3 tool per langkah: sisanya ditolak", (hasil2.match(/melebihi batas 3/g) ?? []).length === 2, hasil2.slice(0, 300));

  // 5. Tool gagal dilaporkan sebagai galat, bukan hasil kosong
  r = await mulai([tools({ name: "hitung_anggaran_arus", input: { daftar_arus: [1, null] } }), teks(JAWAB)]);
  cek("tool gagal: error dikirim dengan is_error", JSON.stringify(r.m.dilihat[1].messages).includes('"is_error":true') && r.state.trace.some((t) => t.jenis === "tool_gagal"));
  r = await mulai([tools({ name: "tool_palsu" }), teks(JAWAB)]);
  cek("tool tidak dikenal -> error", JSON.stringify(r.m.dilihat[1].messages).includes("tool tidak dikenal"));
  r = await mulai([tools({ name: "simpan_ringkasan_desain" }), teks(JAWAB)]);
  cek("tool simpan tanpa permintaan simpan -> error", JSON.stringify(r.m.dilihat[1].messages).includes("pengguna tidak meminta penyimpanan") && r.state.simpanDiminta === false);

  // 6. Validasi jawaban akhir: diperbaiki sekali, lalu gagal
  const buruk = JAWAB.replace("3.6 V", "9 V").replace('"nilai":3.6', '"nilai":9');
  r = await mulai([CARI, teks(buruk), teks(JAWAB)]);
  cek("jawaban akhir buruk -> diminta memperbaiki sekali -> lolos", r.state.status === "selesai" && r.state.langkah === 3, r.state);
  r = await mulai([CARI, teks(buruk), teks(buruk)]);
  cek("buruk dua kali -> gagal, tanpa baris", r.state.status === "gagal" && !r.state.baris && (r.state.galat?.length ?? 0) > 0, r.state.status);
  r = await mulai([CARI, teks("bukan json")], { maxLangkah: 6 });
  cek("bukan JSON terus-menerus -> gagal", r.state.status === "gagal");

  // 7. Model gagal
  r = await mulai([new Error("502")]);
  cek("model gagal -> status gagal, dicoba ulang sekali (2 percobaan)", r.state.status === "gagal" && r.m.dilihat.length === 2, r.m.dilihat.length);

  // 8. Persetujuan manusia
  r = await mulai([CARI, tools({ name: "simpan_ringkasan_desain" }), teks(JAWAB)], { simpanSebagai: "ringkasan-uji" });
  cek("simpan: menunggu_persetujuan, belum ada berkas", r.state.status === "menunggu_persetujuan" && r.state.usulanSimpan?.berkas === "keluaran/draf/ringkasan-uji.md", r.state);
  cek("simpan: usulan memuat isi yang akan ditulis", (r.state.usulanSimpan?.isi ?? "").includes("# Ringkasan Desain") && (r.state.usulanSimpan?.ukuranByte ?? 0) > 0);
  cek("simpan: isi usulan dibuat kode dari baris tervalidasi (memuat bukti harfiah)", (r.state.usulanSimpan?.isi ?? "").includes("Supply voltage VDD -0.3 to 3.6 V"));
  cek("simpan: belum ada berkas sebelum persetujuan", (await readdir(dir)).length === 0);
  const id = r.state.id;
  const tolak = await putuskan(r.store, id, "tolak", dir);
  cek("tolak: status ditolak, tidak ada berkas", tolak.status === 200 && tolak.state?.status === "ditolak" && (await readdir(dir)).length === 0, tolak);
  cek("tolak: persetujuan sesudah ditolak -> 409", (await putuskan(r.store, id, "setuju", dir)).status === 409);

  r = await mulai([CARI, tools({ name: "simpan_ringkasan_desain" }), teks(JAWAB)], { simpanSebagai: "ringkasan-uji" });
  const setuju = await putuskan(r.store, r.state.id, "setuju", dir);
  cek("setuju: berkas ditulis", setuju.status === 200 && setuju.state?.status === "disimpan" && (await readdir(dir)).join() === "ringkasan-uji.md", setuju);
  cek("setuju: isi berkas = ringkasan tervalidasi", (await readFile(path.join(dir, "ringkasan-uji.md"), "utf8")).includes("Supply voltage VDD -0.3 to 3.6 V"));
  cek("setuju kedua pada tugas yang sama -> 409", (await putuskan(r.store, r.state.id, "setuju", dir)).status === 409);

  // 9. Tidak menimpa
  r = await mulai([CARI, tools({ name: "simpan_ringkasan_desain" }), teks(JAWAB)], { simpanSebagai: "ringkasan-uji" });
  const timpa = await putuskan(r.store, r.state.id, "setuju", dir);
  cek("berkas sudah ada: ditolak 409, isi lama utuh, tugas tetap menunggu", timpa.status === 409 && (await r.store.load(r.state.id))?.status === "menunggu_persetujuan");
  await writeFile(path.join(dir, "lama.md"), "ISI LAMA");
  cek("simpanKeBerkas tidak menimpa", "error" in (await simpanKeBerkas("lama", "ISI BARU", dir)) && (await readFile(path.join(dir, "lama.md"), "utf8")) === "ISI LAMA");

  // 10. Keamanan nama dan id
  for (const n of ["../x", "a/b", "A", "x.md", ""]) cek(`simpanKeBerkas menolak nama ${JSON.stringify(n)}`, "error" in (await simpanKeBerkas(n, "isi", dir)));
  cek("putuskan: id tidak valid -> 400", (await putuskan(r.store, "../../etc/passwd", "setuju", dir)).status === 400);
  cek("putuskan: id tidak ada -> 404", (await putuskan(r.store, "abcdefgh-0000", "setuju", dir)).status === 404);
  const selesaiBiasa = await mulai([CARI, teks(JAWAB)]);
  cek("putuskan: tugas yang tidak menunggu persetujuan -> 409", (await putuskan(selesaiBiasa.store, selesaiBiasa.state.id, "setuju", dir)).status === 409);
  const tanpaNama = await mulai([CARI, tools({ name: "simpan_ringkasan_desain" }), teks(JAWAB)]);
  cek("tanpa simpanSebagai dari pengguna, model tidak bisa memicu usulan", tanpaNama.state.status === "selesai" && !tanpaNama.state.usulanSimpan);

  // 11. Usulan hanya untuk jawaban BERHASIL
  const klar = JSON.stringify([{ status: "PERLU_KLARIFIKASI", komponen: "", parameter: "Sebutkan komponen", jenis_nilai: "tidak_dapat_ditentukan", nilai: null, satuan: "lainnya", kondisi: null, bukti: "", rujukan: "" }]);
  r = await mulai([tools({ name: "simpan_ringkasan_desain" }), teks(klar)], { simpanSebagai: "x1" });
  cek("jawaban bukan BERHASIL tidak diusulkan untuk disimpan", r.state.status === "selesai" && !r.state.usulanSimpan, r.state.status);

  await rm(dir, { recursive: true, force: true });
  selesai("test-agent");
})();
