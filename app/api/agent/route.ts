import { readFile } from "node:fs/promises";
import path from "node:path";
import { runAgent } from "@/lib/agent";
import { fileStore, ID_RE } from "@/lib/agent-store";
import { bersihkanPertanyaan, NAMA_BERKAS_RE } from "@/lib/guard";
import { adaKunci, anthropicChat } from "@/lib/llm";
import { pencariBersama } from "@/lib/rag-muat";

const store = fileStore(path.join(process.cwd(), "data", "tugas"));

// Mulai tugas agent. Body: { permintaan, simpanSebagai? }
export async function POST(req: Request) {
  let body: { permintaan?: unknown; simpanSebagai?: unknown };
  try { body = await req.json(); } catch { return Response.json({ galat: "Body bukan JSON." }, { status: 400 }); }

  const p = bersihkanPertanyaan(body.permintaan); // lapis 1
  if (!p.ok) return Response.json({ galat: p.alasan }, { status: 400 });
  let simpanSebagai: string | undefined;
  if (body.simpanSebagai !== undefined && body.simpanSebagai !== "") {
    if (typeof body.simpanSebagai !== "string" || !NAMA_BERKAS_RE.test(body.simpanSebagai)) return Response.json({ galat: "simpanSebagai hanya boleh huruf kecil, angka, dan tanda hubung (maks 40 karakter)." }, { status: 400 });
    simpanSebagai = body.simpanSebagai;
  }
  if (!adaKunci()) return Response.json({ galat: "Kunci model belum dikonfigurasi (ANTHROPIC_API_KEY di .env.local)." }, { status: 503 });

  try {
    const systemPrompt = await readFile(path.join(process.cwd(), "prompts", "agent-v1.md"), "utf8");
    const siap = await pencariBersama(); // null kalau indeks belum dibangun
    const state = await runAgent({ permintaan: p.teks, systemPrompt, chat: anthropicChat(), store, simpanSebagai, pencari: siap?.pencari, ambang: siap?.ambang });
    return Response.json(state);
  } catch {
    return Response.json({ galat: "Agent gagal dijalankan." }, { status: 502 });
  }
}

// Baca state tugas. /api/agent?id=...
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID_RE.test(id)) return Response.json({ galat: "ID tugas tidak valid." }, { status: 400 });
  const state = await store.load(id);
  return state ? Response.json(state) : Response.json({ galat: "Tugas tidak ditemukan." }, { status: 404 });
}
