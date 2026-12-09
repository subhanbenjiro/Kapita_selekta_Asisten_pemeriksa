import { chunkHalaman, potong, type ItemManifest } from "./rag-chunk";
import { pencariLeksikal } from "./rag-index";
import { ambilSumber } from "./rag";
import { periksaIndeks } from "./rag-schema";
import { cek, selesai } from "./test-util";

// Dokumen FIKSI untuk uji, bukan datasheet nyata.
const A: ItemManifest = { file: "data/pdf/a.pdf", komponen: "MCU-A", dokumen: "Datasheet MCU-A rev 1", jenis: "datasheet" };
const B: ItemManifest = { file: "data/pdf/b.pdf", komponen: "SENS-B", dokumen: "Datasheet SENS-B rev 2", jenis: "datasheet" };
const halamanA = [
  "1 Absolute Maximum Ratings\nSupply voltage VDD -0.3 to 3.6 V\nInput voltage on any pin -0.3 to VDD+0.3 V\nStorage temperature -40 to 125 C",
  "2 Recommended Operating Conditions\nSupply voltage VDD 3.0 3.3 3.6 V\nOperating temperature -40 to 85 C\nPIN DESCRIPTION\nGPIO0 digital input output with internal pull up resistor",
];
const halamanB = ["1 Electrical Characteristics\nHumidity sensor output voltage 0 to 5 V ratiometric\nSupply current measuring 1.5 mA typical\nResponse time 8 seconds"];

const ca = chunkHalaman(halamanA, A, 0);
const cb = chunkHalaman(halamanB, B, ca.length);
const semua = [...ca, ...cb];

cek("chunk: id berurutan c0000...", semua.map((c) => c.id).join() === semua.map((_, i) => `c${String(i).padStart(4, "0")}`).join(), semua.map((c) => c.id));
cek("chunk: halaman dan komponen tercatat", ca[0].halaman === 1 && ca[ca.length - 1].halaman === 2 && cb[0].komponen === "SENS-B");
cek("chunk: judul bagian terdeteksi", ca.some((c) => c.bagian.includes("Absolute Maximum")) && ca.some((c) => c.bagian.includes("PIN DESCRIPTION")), ca.map((c) => c.bagian));
cek("chunk: pemisahan di judul, baris angka tidak terpotong", ca.some((c) => c.teks.includes("Supply voltage VDD -0.3 to 3.6 V")));
cek("chunk: blok terlalu pendek dibuang", chunkHalaman(["x\ny"], A).length === 0);
const panjang = "abcdefghij".repeat(40);
const p = potong(panjang, 100, 20);
cek("potong: tumpang tindih 20 karakter", p.length > 1 && p[0].slice(-20) === p[1].slice(0, 20) && p.every((s) => s.length <= 100));
cek("potong: teks pendek utuh", potong("pendek", 100, 20).length === 1);

const pencari = pencariLeksikal(semua);
const top = (q: string) => pencari.cari(q, 1)[0];
cek("cari: batas mutlak tegangan catu -> chunk Absolute Maximum", top("batas mutlak supply voltage VDD absolute maximum").chunk.bagian.includes("Absolute Maximum"), top("batas mutlak supply voltage VDD absolute maximum").chunk.bagian);
cek("cari: arus sensor -> SENS-B", top("supply current measuring sensor").chunk.komponen === "SENS-B");
cek("cari: skor di antara 0 dan 1", pencari.cari("supply voltage", 4).every((h) => h.skor >= 0 && h.skor <= 1.0000001));
cek("cari: urut menurun", (() => { const r = pencari.cari("supply voltage VDD", 4); return r.every((h, i) => i === 0 || r[i - 1].skor >= h.skor); })());
cek("cari: topN dihormati", pencari.cari("voltage", 2).length === 2);
cek("cari: kueri di luar kosakata -> skor 0", top("harga kamera mirrorless diskon").skor === 0, top("harga kamera mirrorless diskon").skor);

const s1 = ambilSumber("supply voltage VDD absolute maximum", pencari, 0.15);
cek("ambang: pertanyaan ada dasarnya lolos", s1.dipakai.length > 0 && Object.keys(s1.terambil).length === s1.dipakai.length, s1.dipakai.length);
const s2 = ambilSumber("harga kamera mirrorless diskon", pencari, 0.15);
cek("ambang: pertanyaan tanpa dasar ditolak (tanpa chunk)", s2.dipakai.length === 0);
const s3 = ambilSumber("supply voltage", pencari, 0, 4, ["SENS-B"]);
cek("filter komponen: hanya chunk komponen terpilih", s3.dipakai.every((h) => h.chunk.komponen === "SENS-B"));
cek("dipakai maksimal TOP_N", ambilSumber("voltage", pencari, 0, 2).dipakai.length <= 2);

cek("indeks sah diterima", periksaIndeks({ versi: 1, dibuat: "x", chunks: semua }) !== null);
cek("indeks salah versi ditolak", periksaIndeks({ versi: 2, chunks: semua }) === null);
cek("indeks chunk rusak ditolak", periksaIndeks({ versi: 1, chunks: [{ id: "x" }] }) === null);
cek("indeks bukan objek ditolak", periksaIndeks("x") === null && periksaIndeks(null) === null);

selesai("test-rag");
