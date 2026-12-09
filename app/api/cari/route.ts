import { bersihkanPertanyaan } from "@/lib/guard";
import { infoChunk, ambilSumber } from "@/lib/rag";
import { pencariBersama } from "@/lib/rag-muat";

// Pencarian di dokumen TANPA model: hanya retrieval dan keputusan ambang. Berguna untuk melihat potongan yang akan
// dikirim ke /api/periksa, dan bekerja tanpa kunci model. Body: { pertanyaan, komponen?: string[] }
export async function POST(req: Request) {
  let body: { pertanyaan?: unknown; komponen?: unknown };
  try { body = await req.json(); } catch { return Response.json({ galat: "Body bukan JSON." }, { status: 400 }); }

  const p = bersihkanPertanyaan(body.pertanyaan); // lapis 1
  if (!p.ok) return Response.json({ galat: p.alasan }, { status: 400 });
  const komponen = Array.isArray(body.komponen) ? body.komponen.filter((k): k is string => typeof k === "string").slice(0, 20) : undefined;

  const siap = await pencariBersama();
  if (!siap) return Response.json({ galat: "Indeks dokumen belum dibangun. Jalankan: npm run indeks" }, { status: 503 });

  try {
    const s = ambilSumber(p.teks, siap.pencari, siap.ambang, 4, komponen);
    return Response.json({
      ambang: siap.ambang,
      jumlahChunk: siap.jumlahChunk,
      keputusan: s.dipakai.length > 0 ? "ADA_DASAR" : "TIDAK_ADA_DI_SUMBER",
      hasil: infoChunk(s.hasil).map((c) => ({ ...c, teks: undefined, cuplikan: c.teks.slice(0, 400), dipakai: s.dipakai.some((d) => d.chunk.id === c.id) })),
    });
  } catch {
    return Response.json({ galat: "Pencarian gagal." }, { status: 502 });
  }
}

// Info indeks untuk antarmuka: daftar komponen dan ambang aktif.
export async function GET() {
  const siap = await pencariBersama();
  if (!siap) return Response.json({ siap: false });
  return Response.json({ siap: true, jumlahChunk: siap.jumlahChunk, ambang: siap.ambang, komponen: [...new Set(siap.pencari.chunks.map((c) => c.komponen))].sort() });
}
