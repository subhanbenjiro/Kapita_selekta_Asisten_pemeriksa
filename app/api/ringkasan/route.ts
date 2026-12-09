import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { DRAF_DIR } from "@/lib/agent-tools";
import { NAMA_BERKAS_RE } from "@/lib/guard";

// Daftar ringkasan desain yang sudah disetujui. /api/ringkasan atau /api/ringkasan?nama=...
export async function GET(req: Request) {
  const nama = new URL(req.url).searchParams.get("nama");
  if (nama !== null) {
    if (!NAMA_BERKAS_RE.test(nama)) return Response.json({ galat: "Nama tidak sah." }, { status: 400 });
    try { return Response.json({ nama, isi: await readFile(path.join(DRAF_DIR, `${nama}.md`), "utf8") }); } catch { return Response.json({ galat: "Tidak ditemukan." }, { status: 404 }); }
  }
  try {
    const berkas = (await readdir(DRAF_DIR)).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).filter((n) => NAMA_BERKAS_RE.test(n)).sort();
    return Response.json({ daftar: berkas });
  } catch {
    return Response.json({ daftar: [] });
  }
}
