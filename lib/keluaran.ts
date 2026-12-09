import type { Baris, HasilPeriksa, Status } from "./schema";

// Pembantu keluaran: baris status, pengurai JSON model, dan ringkasan deterministik.

export function barisStatus(status: Status, pesan: string): Baris {
  return { status, komponen: "", parameter: pesan, jenis_nilai: "tidak_dapat_ditentukan", nilai: null, satuan: "lainnya", kondisi: null, bukti: "", rujukan: "" };
}

export function hasil(baris: Baris[], pesan = "", opsi: Partial<Omit<HasilPeriksa, "status" | "pesan" | "baris">> = {}): HasilPeriksa {
  return {
    status: baris.length > 0 ? baris[0].status : "GAGAL_VALIDASI",
    pesan,
    baris,
    galat: opsi.galat ?? [],
    chunk: opsi.chunk ?? [],
    mentah: opsi.mentah ?? "",
    divalidasi: opsi.divalidasi ?? true,
  };
}

export function parseJson(teks: string): unknown {
  return JSON.parse(teks.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
}

// Ringkasan dibuat KODE dari baris yang lolos validasi, bukan teks bebas model.
export function susunRingkasan(pertanyaan: string, baris: Baris[]): string {
  const out = ["# Ringkasan Desain", "", `Pertanyaan: ${pertanyaan}`, "", "| Komponen | Parameter | Jenis | Nilai | Kondisi | Rujukan |", "|---|---|---|---|---|---|"];
  for (const b of baris) {
    const nilai = b.nilai === null ? "-" : `${b.nilai} ${b.satuan}`;
    out.push(`| ${b.komponen} | ${b.parameter} | ${b.jenis_nilai} | ${nilai} | ${b.kondisi ?? "-"} | ${b.rujukan} |`);
  }
  out.push("", "## Bukti (kutipan harfiah)");
  for (const b of baris) out.push(`- ${b.rujukan}: "${b.bukti}"`);
  out.push("", "> Dibuat dari keluaran yang lolos validasi kode. Verifikasi ke datasheet resmi sebelum merakit.");
  return out.join("\n");
}
