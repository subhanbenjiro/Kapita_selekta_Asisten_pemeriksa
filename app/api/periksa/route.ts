import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import { bersihkanPertanyaan } from "@/lib/guard";
import { adaKunci, anthropicChat } from "@/lib/llm";
import { jawabPeriksa } from "@/lib/periksa";
import { pencariBersama } from "@/lib/rag-muat";

// Pemeriksa datasheet: retrieval -> model -> validasi kode. Body: { pertanyaan, komponen?: string[] }
export async function POST(req: Request) {
  let body: { pertanyaan?: unknown; komponen?: unknown };
  try { body = await req.json(); } catch { return Response.json({ galat: "Body bukan JSON." }, { status: 400 }); }

  const p = bersihkanPertanyaan(body.pertanyaan); // lapis 1
  if (!p.ok) return Response.json({ galat: p.alasan }, { status: 400 });
  const komponen = Array.isArray(body.komponen) ? body.komponen.filter((k): k is string => typeof k === "string").slice(0, 20) : undefined;

  if (!adaKunci()) return Response.json({ galat: "Kunci model belum dikonfigurasi (ANTHROPIC_API_KEY di .env.local). Tab Cari tetap bisa dipakai tanpa model." }, { status: 503 });
  const siap = await pencariBersama();
  if (!siap) return Response.json({ galat: "Indeks dokumen belum dibangun. Jalankan: npm run indeks" }, { status: 503 });

  try {
    const systemPrompt = await readFile(path.join(process.cwd(), "prompts", "sistem-web-v1.md"), "utf8");
    const h = await jawabPeriksa({
      pertanyaan: p.teks, pencari: siap.pencari, ambang: siap.ambang, systemPrompt, chat: anthropicChat(), komponen,
      catatGagal: async (q, galat, mentah) => {
        try { await appendFile(path.join(process.cwd(), "gagal.jsonl"), JSON.stringify({ pertanyaan: q, galat, mentah }) + "\n", "utf8"); } catch { /* abaikan */ }
      },
    });
    return Response.json(h);
  } catch {
    return Response.json({ galat: "Pemanggilan model gagal." }, { status: 502 });
  }
}
