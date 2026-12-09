"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarisKartu } from "../BarisKartu";
import { CONTOH_AGENT, CONTOH_PERTANYAAN } from "@/lib/examples";
import type { Baris, HasilPeriksa } from "@/lib/schema";
import type { TaskState } from "@/lib/agent-store";

type Tab = "cari" | "periksa" | "agent" | "tersimpan";
interface Info { siap: boolean; jumlahChunk?: number; ambang?: number; komponen?: string[] }
interface HasilCari { ambang: number; jumlahChunk: number; keputusan: string; hasil: { id: string; komponen: string; halaman: number; bagian: string; skor: number; cuplikan: string; dipakai: boolean }[] }
type Galat = { galat: string };

async function kirim<T>(url: string, body: unknown): Promise<T | Galat> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return (await r.json()) as T | Galat;
  } catch {
    return { galat: "Tidak bisa menghubungi server." };
  }
}
const adaGalat = (x: unknown): x is Galat => typeof x === "object" && x !== null && "galat" in x && typeof (x as Galat).galat === "string";

export default function HalamanAI() {
  const [tab, setTab] = useState<Tab>("cari");
  const [info, setInfo] = useState<Info | null>(null);
  const [pertanyaan, setPertanyaan] = useState("");
  const [pilih, setPilih] = useState<string[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  const [cari, setCari] = useState<HasilCari | null>(null);
  const [periksa, setPeriksa] = useState<HasilPeriksa | null>(null);
  const [agen, setAgen] = useState<TaskState | null>(null);
  const [simpanSebagai, setSimpanSebagai] = useState("");
  const [daftar, setDaftar] = useState<string[]>([]);
  const [isi, setIsi] = useState<{ nama: string; isi: string } | null>(null);

  useEffect(() => { fetch("/api/cari").then((r) => r.json()).then(setInfo).catch(() => setInfo({ siap: false })); }, []);
  useEffect(() => { if (tab === "tersimpan") fetch("/api/ringkasan").then((r) => r.json()).then((d) => setDaftar(d.daftar ?? [])).catch(() => setDaftar([])); }, [tab, agen?.status]);

  async function jalankan(aksi: () => Promise<void>) {
    setSibuk(true); setGalat("");
    try { await aksi(); } finally { setSibuk(false); }
  }
  const komponen = pilih.length > 0 ? pilih : undefined;

  const doCari = () => jalankan(async () => {
    const r = await kirim<HasilCari>("/api/cari", { pertanyaan, komponen });
    if (adaGalat(r)) { setGalat(r.galat); setCari(null); } else setCari(r);
  });
  const doPeriksa = () => jalankan(async () => {
    const r = await kirim<HasilPeriksa>("/api/periksa", { pertanyaan, komponen });
    if (adaGalat(r)) { setGalat(r.galat); setPeriksa(null); } else setPeriksa(r);
  });
  const doAgen = () => jalankan(async () => {
    const r = await kirim<TaskState>("/api/agent", { permintaan: pertanyaan, simpanSebagai: simpanSebagai || undefined });
    if (adaGalat(r)) { setGalat(r.galat); setAgen(null); } else setAgen(r);
  });
  const putuskan = (keputusan: "setuju" | "tolak") => jalankan(async () => {
    if (!agen) return;
    const r = await kirim<TaskState>("/api/agent/setujui", { id: agen.id, keputusan });
    if (adaGalat(r)) setGalat(r.galat); else setAgen(r);
  });
  async function bukaRingkasan(nama: string) {
    const r = await fetch(`/api/ringkasan?nama=${encodeURIComponent(nama)}`).then((x) => x.json());
    setIsi(r.isi ? { nama, isi: r.isi } : null);
  }

  const contoh = tab === "agent" ? CONTOH_AGENT : CONTOH_PERTANYAAN;

  return (
    <main className="halaman">
      <h1 className="judul">Pemeriksa Datasheet (lapisan AI)</h1>
      <nav className="menu">
        <Link href="/">Kalkulator rangkaian</Link>
        <Link href="/ai">Pemeriksa datasheet (AI)</Link>
      </nav>
      <p className="catatan">Model mengusulkan, kode memvalidasi, manusia menyetujui. Bantuan baca, bukan jaminan: selalu cek ke datasheet resmi.</p>
      <div className="catatan">
        Indeks: {info?.siap ? `${info.jumlahChunk} chunk, ambang ${info.ambang}` : "belum ada (jalankan npm run indeks)"}
      </div>

      <div className="tab">
        {([["cari", "Cari di dokumen"], ["periksa", "Periksa"], ["agent", "Agent"], ["tersimpan", "Ringkasan tersimpan"]] as [Tab, string][]).map(([k, n]) => (
          <button key={k} className={tab === k ? "aktif" : ""} onClick={() => { setTab(k); setGalat(""); }}>{n}</button>
        ))}
      </div>

      {tab !== "tersimpan" && (
        <section className="panel">
          {tab === "cari" && <div className="catatan">Pencarian tanpa model: menampilkan potongan dokumen yang akan dikirim ke model dan keputusan ambang.</div>}
          <label>{tab === "agent" ? "Permintaan berlangkah" : "Pertanyaan spesifikasi atau kompatibilitas"}
            <textarea value={pertanyaan} onChange={(e) => setPertanyaan(e.target.value)} maxLength={500} placeholder="mis. Berapa batas mutlak tegangan catu dan tegangan kerja yang direkomendasikan?" />
          </label>
          <div className="baris">
            {contoh.map((c) => <button key={c.label} className="sekunder" onClick={() => setPertanyaan(c.teks)} title={(c as { harapan?: string }).harapan}>{c.label}</button>)}
          </div>
          {tab !== "agent" && info?.komponen && info.komponen.length > 0 && (
            <label>Batasi ke komponen/dokumen (kosong = semua)
              <select multiple value={pilih} onChange={(e) => setPilih([...e.target.selectedOptions].map((o) => o.value))}>
                {info.komponen.map((k) => <option key={k}>{k}</option>)}
              </select>
            </label>
          )}
          {tab === "agent" && (
            <label>Simpan ringkasan sebagai (opsional; huruf kecil, angka, tanda hubung)
              <input value={simpanSebagai} onChange={(e) => setSimpanSebagai(e.target.value)} placeholder="mis. ringkasan-node-1" />
            </label>
          )}
          <div className="baris">
            <button disabled={sibuk || pertanyaan.trim() === ""} onClick={tab === "cari" ? doCari : tab === "periksa" ? doPeriksa : doAgen}>
              {sibuk ? "Memproses…" : tab === "cari" ? "Cari" : tab === "periksa" ? "Periksa" : "Jalankan agent"}
            </button>
          </div>
          {galat && <div className="galat" role="alert">{galat}</div>}
        </section>
      )}

      {tab === "cari" && cari && (
        <section className="panel">
          <div><span className={`lencana b-${cari.keputusan}`}>{cari.keputusan}</span> <span className="catatan">ambang {cari.ambang} · {cari.jumlahChunk} chunk</span></div>
          <table>
            <thead><tr><th>Chunk</th><th>Komponen</th><th>Hal.</th><th>Bagian</th><th>Skor</th><th>Dipakai</th></tr></thead>
            <tbody>{cari.hasil.map((h) => <tr key={h.id}><td>{h.id}</td><td>{h.komponen}</td><td>{h.halaman}</td><td>{h.bagian}</td><td>{h.skor}</td><td>{h.dipakai ? "ya" : "tidak"}</td></tr>)}</tbody>
          </table>
          {cari.hasil.map((h) => <details key={h.id}><summary>{h.id} · {h.komponen} · hal. {h.halaman}</summary><pre>{h.cuplikan}</pre></details>)}
        </section>
      )}

      {tab === "periksa" && periksa && (
        <section className="panel">
          <div><span className={`lencana b-${periksa.status}`}>{periksa.status}</span> {periksa.pesan}</div>
          {periksa.galat.length > 0 && <div className="galat">Gagal validasi kode:<ul>{periksa.galat.map((g) => <li key={g}>{g}</li>)}</ul></div>}
          {periksa.baris.map((b: Baris, i: number) => <BarisKartu key={i} b={b} />)}
          {periksa.mentah && !periksa.divalidasi && <details><summary>Keluaran mentah model (tidak dipercaya)</summary><pre>{periksa.mentah}</pre></details>}
          {periksa.chunk.length > 0 && <details><summary>Chunk rujukan ({periksa.chunk.length})</summary>{periksa.chunk.map((c) => <div key={c.id}><strong>{c.id}</strong> · {c.komponen} · hal. {c.halaman} · skor {c.skor}<pre>{c.teks}</pre></div>)}</details>}
        </section>
      )}

      {tab === "agent" && agen && (
        <section className="panel">
          <div><span className={`lencana b-${agen.status}`}>{agen.status}</span> {agen.pesan} <span className="catatan">({agen.langkah}/{agen.maxLangkah} langkah)</span></div>
          {agen.baris?.map((b, i) => <BarisKartu key={i} b={b} />)}
          {agen.galat && <div className="galat">Gagal validasi:<ul>{agen.galat.map((g) => <li key={g}>{g}</li>)}</ul></div>}
          {agen.usulanSimpan && agen.status === "menunggu_persetujuan" && (
            <div className="kartu">
              <strong>Usulan menulis berkas {agen.usulanSimpan.berkas}</strong> ({agen.usulanSimpan.ukuranByte} byte). Belum ada yang ditulis.
              <pre>{agen.usulanSimpan.isi}</pre>
              <div className="baris">
                <button disabled={sibuk} onClick={() => putuskan("setuju")}>Setujui &amp; simpan</button>
                <button className="sekunder" disabled={sibuk} onClick={() => putuskan("tolak")}>Tolak</button>
              </div>
            </div>
          )}
          <details><summary>Trace ({agen.trace.length})</summary>
            <table><tbody>{agen.trace.map((t, i) => <tr key={i}><td>{t.langkah}</td><td>{t.jenis}</td><td>{t.ringkas}</td></tr>)}</tbody></table>
          </details>
          <div className="catatan">ID tugas: {agen.id}</div>
        </section>
      )}

      {tab === "tersimpan" && (
        <section className="panel">
          {daftar.length === 0 ? <div className="catatan">Belum ada ringkasan yang disetujui.</div> : (
            <div className="baris">{daftar.map((n) => <button key={n} className="sekunder" onClick={() => bukaRingkasan(n)}>{n}</button>)}</div>
          )}
          {isi && <pre>{isi.isi}</pre>}
        </section>
      )}
    </main>
  );
}
