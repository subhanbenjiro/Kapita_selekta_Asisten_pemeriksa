import { appendFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG, MODEL_DEFAULT } from "./config";

// Klien model (Anthropic Messages API lewat fetch, tanpa SDK). Kunci dibaca dari lingkungan
// (.env.local: ANTHROPIC_API_KEY, MODEL, ANTHROPIC_BASE_URL (opsional), TARIF_MASUK_PER_JUTA, TARIF_KELUAR_PER_JUTA) dan tidak pernah masuk kode.

export type Blok =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

export interface Pesan {
  role: "user" | "assistant";
  content: string | Blok[];
}

export interface Balasan {
  content: Blok[];
  stop_reason: string;
}

export type ChatFn = (system: string, messages: Pesan[], tools?: unknown[], label?: string) => Promise<Balasan>;

export const teksDari = (r: Balasan) => r.content.filter((b): b is Extract<Blok, { type: "text" }> => b.type === "text").map((b) => b.text).join("");

export function adaKunci(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

async function catatPemakaian(model: string, label: string, masuk: number, keluar: number) {
  const tm = process.env.TARIF_MASUK_PER_JUTA, tk = process.env.TARIF_KELUAR_PER_JUTA;
  const biaya = tm && tk ? (masuk * Number(tm) + keluar * Number(tk)) / 1e6 : "";
  const file = path.join(process.cwd(), "catatan-pemakaian.csv");
  const baris = `${new Date().toISOString()},${model},${label},${masuk},${keluar},${biaya}\n`;
  try {
    await appendFile(file, baris, { flag: "a" });
  } catch {
    /* pencatatan tidak boleh menggagalkan permintaan */
  }
}

export function anthropicChat(): ChatFn {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY belum diisi.");
  const model = process.env.MODEL || MODEL_DEFAULT;
  return async (system, messages, tools = [], label = "") => {
    const res = await fetch(`${(process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: CONFIG.MAX_TOKENS,
        temperature: CONFIG.TEMPERATURE,
        system,
        messages,
        ...(tools.length > 0 ? { tools } : {}),
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Model membalas ${res.status}.`);
    const data = (await res.json()) as { content?: Blok[]; stop_reason?: string; usage?: { input_tokens?: number; output_tokens?: number } };
    if (!Array.isArray(data.content)) throw new Error("Balasan model tidak punya content.");
    await catatPemakaian(model, label, data.usage?.input_tokens ?? 0, data.usage?.output_tokens ?? 0);
    return { content: data.content, stop_reason: data.stop_reason ?? "" };
  };
}
