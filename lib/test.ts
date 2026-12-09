// Uji validator (skema tertutup + bukti harfiah). Tanpa model, tanpa jaringan.
// Teks chunk di bawah adalah FIKSI untuk uji, bukan kutipan datasheet nyata.
import { angkaAdaDiTeks, validasi } from "./validator";
import { barisStatus } from "./keluaran";
import { cek, selesai } from "./test-util";

const TERAMBIL = {
  c0001: "Absolute Maximum Ratings\nSupply voltage VDD  -0.3 to 3.6 V\nInput voltage on any pin  -0.3 to VDD+0.3 V",
  c0002: "Recommended Operating Conditions\nSupply voltage VDD  3.0 3.3 3.6 V\nOperating current, TX mode  240 mA",
};
const baris = (o: Record<string, unknown> = {}) => ({
  status: "BERHASIL", komponen: "X1", parameter: "Supply voltage VDD", jenis_nilai: "abs_max", nilai: 3.6, satuan: "V",
  kondisi: null, bukti: "Supply voltage VDD  -0.3 to 3.6 V", rujukan: "c0001 hal. 1", ...o,
});
const galatDari = (x: unknown) => validasi(x, TERAMBIL).galat;
const ada = (x: unknown, s: string) => galatDari(x).some((g) => g.includes(s));

cek("objek valid lolos", galatDari(baris()).length === 0, galatDari(baris()));
cek("daftar objek valid lolos", galatDari([baris(), baris({ jenis_nilai: "rekomendasi", nilai: 3.3, bukti: "Supply voltage VDD  3.0 3.3 3.6 V", rujukan: "c0002 hal. 1" })]).length === 0);
cek("spasi bukti dinormalkan", galatDari(baris({ bukti: "Supply voltage VDD -0.3 to 3.6 V" })).length === 0);
cek("bukti parafrase ditolak", ada(baris({ bukti: "Catu daya maksimum 3,6 volt" }), "harfiah"));
cek("nilai tidak ada di bukti ditolak", ada(baris({ nilai: 5 }), "tidak muncul di bukti"));
cek("angka tidak boleh potongan angka lain", !angkaAdaDiTeks(3.6, "VDD 13.65 V") && angkaAdaDiTeks(3.6, "VDD 3.6 V"));
cek("koma desimal dianggap sama", angkaAdaDiTeks(3.3, "VDD 3,3 V"));
cek("rujukan bukan chunk terambil ditolak", ada(baris({ rujukan: "c0099 hal. 1" }), "bukan chunk yang terambil"));
cek("rujukan tanpa id ditolak", ada(baris({ rujukan: "halaman 1" }), "tidak memuat id chunk"));
cek("bukti dari chunk lain ditolak", ada(baris({ rujukan: "c0002 hal. 1" }), "harfiah"));
cek("bukti kosong ditolak", ada(baris({ bukti: "" }), "bukti kosong"));
cek("kunci tambahan ditolak", ada({ ...baris(), saran: "pakai 3,3 V" }, "kunci harus persis"));
cek("kunci kurang ditolak", (() => { const b = baris(); delete (b as Record<string, unknown>).kondisi; return ada(b, "kunci harus persis"); })());
cek("enum jenis_nilai tertutup", ada(baris({ jenis_nilai: "batas" }), "jenis_nilai tidak sah"));
cek("enum satuan tertutup", ada(baris({ satuan: "volt" }), "satuan tidak sah"));
cek("enum status tertutup", ada(baris({ status: "OK" }), "status tidak sah"));
cek("nilai string ditolak", ada(baris({ nilai: "3.6" }), "nilai harus angka"));
cek("nilai null butuh tidak_dapat_ditentukan", ada(baris({ nilai: null }), "nilai null hanya untuk"));
cek("kondisi kutipan lolos", galatDari(baris({ jenis_nilai: "typ", nilai: 240, satuan: "mA", kondisi: "TX mode", bukti: "Operating current, TX mode  240 mA", rujukan: "c0002 hal. 1" })).length === 0);
cek("kondisi karangan ditolak", ada(baris({ jenis_nilai: "typ", nilai: 240, satuan: "mA", kondisi: "pada suhu 25 C saat idle", bukti: "Operating current, TX mode  240 mA", rujukan: "c0002 hal. 1" }), "kondisi bukan kutipan"));
cek("penolakan tidak boleh bernilai", ada({ ...barisStatus("DITOLAK", "di luar lingkup"), nilai: 5 }, "tidak boleh memuat nilai"));
cek("penolakan tidak boleh berbukti", ada({ ...barisStatus("TIDAK_ADA_DI_SUMBER", "x"), bukti: "kutipan" }, "tidak boleh memuat bukti"));
cek("baris status valid lolos", galatDari(barisStatus("TIDAK_ADA_DI_SUMBER", "tidak ada")).length === 0);
cek("status campuran ditolak", ada([baris(), barisStatus("DITOLAK", "x")], "status campuran"));
cek("penolakan harus satu objek", ada([barisStatus("DITOLAK", "x"), barisStatus("DITOLAK", "y")], "harus satu objek"));
cek("daftar kosong ditolak", ada([], "keluaran kosong"));
cek("bukan objek ditolak", ada("teks bebas", "bukan objek"));

selesai("test (validator)");
