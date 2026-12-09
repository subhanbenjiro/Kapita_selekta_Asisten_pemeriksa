import { cekBatas, hitungAnggaranArus, hitungPembagiTegangan } from "./tools";
import { cek, selesai } from "./test-util";

const p = hitungPembagiTegangan(5, 10000, 20000);
cek("pembagi: contoh tangan 5 V, 10 kΩ, 20 kΩ -> 3,333 V", "vout" in p && Math.abs(p.vout - 3.3333333) < 1e-6, p);
cek("pembagi: Vout tidak melebihi Vin", "vout" in p && p.vout < 5);
cek("pembagi: string angka diterima", "vout" in hitungPembagiTegangan("5", "10", "20"));
cek("pembagi: bukan angka -> error", "error" in hitungPembagiTegangan("abc", 1, 1));
cek("pembagi: R1+R2=0 -> error", "error" in hitungPembagiTegangan(5, 0, 0));
cek("pembagi: R negatif -> error", "error" in hitungPembagiTegangan(5, -1, 2));
cek("pembagi: null -> error (bukan 0)", "error" in hitungPembagiTegangan(null, 1, 1));

const a = cekBatas(3.3, 3.6, "abs_max");
cek("batas: 3,3 <= 3,6 lulus, selisih 0,3", "lulus" in a && a.lulus && a.selisih === 0.3, a);
const b = cekBatas(5, 3.6, "max");
cek("batas: 5 > 3,6 tidak lulus", "lulus" in b && !b.lulus && b.selisih === -1.4, b);
const c = cekBatas(2.9, 3.0, "min");
cek("batas: min, 2,9 < 3,0 tidak lulus", "lulus" in c && !c.lulus, c);
cek("batas: sama dengan batas lulus", "lulus" in cekBatas(3.6, 3.6, "abs_max") && (cekBatas(3.6, 3.6, "abs_max") as { lulus: boolean }).lulus);
cek("batas: jenis tidak dikenal -> error", "error" in cekBatas(1, 2, "typ"));
cek("batas: nilai bukan angka -> error", "error" in cekBatas("x", 2, "max"));

const t = hitungAnggaranArus([80, 1, 20.5]);
cek("arus: penjumlahan", "total" in t && Math.abs(t.total - 101.5) < 1e-9, t);
cek("arus: daftar kosong -> error", "error" in hitungAnggaranArus([]));
cek("arus: ada nilai tak dikenal -> error, bukan hasil sebagian", "error" in hitungAnggaranArus([80, null, 1]));
cek("arus: bukan daftar -> error", "error" in hitungAnggaranArus("80"));

selesai("test-tools");
