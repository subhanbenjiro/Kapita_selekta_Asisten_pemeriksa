"use client";

import Link from "next/link";
import { useState } from "react";
import { cekBatas, hitungAnggaranArus, hitungPembagiTegangan } from "@/lib/tools";

// Perhitungan DETERMINISTIK oleh kode, bukan model. Batas yang dibandingkan harus berasal dari datasheet.

export default function Kalkulator() {
  const [vin, setVin] = useState("5");
  const [r1, setR1] = useState("10");
  const [r2, setR2] = useState("20");
  const [satuanR, setSatuanR] = useState<"Ω" | "kΩ">("kΩ");
  const [nilai, setNilai] = useState("3.3");
  const [batas, setBatas] = useState("3.6");
  const [jenis, setJenis] = useState("abs_max");
  const [arus, setArus] = useState("80\n1");

  const fak = satuanR === "kΩ" ? 1000 : 1;
  const pembagi = hitungPembagiTegangan(vin, Number(r1) * fak, Number(r2) * fak);
  const cb = cekBatas(nilai, batas, jenis);
  const daftar = arus.split(/\n/).map((s) => (s.trim() === "" ? null : s.trim()));
  const total = hitungAnggaranArus(daftar);

  return (
    <main className="halaman">
      <h1 className="judul">Asisten Pemeriksa Spesifikasi dan Kompatibilitas Komponen</h1>
      <nav className="menu">
        <Link href="/">Kalkulator rangkaian</Link>
        <Link href="/ai">Pemeriksa datasheet (AI)</Link>
      </nav>
      <p className="catatan">Sistem ini bantuan baca, bukan pengganti datasheet resmi. Tidak untuk rangkaian tegangan jaringan atau keselamatan jiwa.</p>

      <section className="panel">
        <h2>Pembagi tegangan</h2>
        <div className="baris">
          <label>Vin (V)<input value={vin} onChange={(e) => setVin(e.target.value)} inputMode="decimal" /></label>
          <label>Satuan resistor
            <select value={satuanR} onChange={(e) => setSatuanR(e.target.value as "Ω" | "kΩ")}><option>Ω</option><option>kΩ</option></select>
          </label>
          <label>R1 ({satuanR})<input value={r1} onChange={(e) => setR1(e.target.value)} inputMode="decimal" /></label>
          <label>R2 ({satuanR})<input value={r2} onChange={(e) => setR2(e.target.value)} inputMode="decimal" /></label>
        </div>
        {"vout" in pembagi ? <div className="angka">Vout = {pembagi.vout.toFixed(3)} V</div> : <div className="galat">{pembagi.error}</div>}
        <div className="catatan">Vout = Vin · R2 / (R1 + R2). Cek tangan: 5 V, 10 kΩ, 20 kΩ → 3,333 V.</div>
      </section>

      <section className="panel">
        <h2>Cek batas</h2>
        <div className="baris">
          <label>Nilai rancangan<input value={nilai} onChange={(e) => setNilai(e.target.value)} inputMode="decimal" /></label>
          <label>Batas dari datasheet<input value={batas} onChange={(e) => setBatas(e.target.value)} inputMode="decimal" /></label>
          <label>Jenis batas
            <select value={jenis} onChange={(e) => setJenis(e.target.value)}><option>abs_max</option><option>max</option><option>min</option></select>
          </label>
        </div>
        {"lulus" in cb ? (
          <div className={cb.lulus ? "ok" : "galat"}>{cb.lulus ? "LULUS" : "TIDAK LULUS"} · selisih {cb.selisih}</div>
        ) : (
          <div className="galat">{cb.error}</div>
        )}
      </section>

      <section className="panel">
        <h2>Anggaran arus (mA)</h2>
        <label>Satu nilai per baris<textarea value={arus} onChange={(e) => setArus(e.target.value)} /></label>
        {"total" in total ? <div className="angka">Total = {total.total.toFixed(2)} mA</div> : <div className="galat">{total.error}</div>}
        <div className="catatan">Ada baris kosong atau bukan angka → galat, bukan hasil sebagian. Bandingkan total dengan batas arus catu di datasheet.</div>
      </section>
    </main>
  );
}
