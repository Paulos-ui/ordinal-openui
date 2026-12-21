// POST /api/answer: ask the Ordinal graph engine for evidence, then stream an OpenUI Lang screen built from it.
// The response is NDJSON: {type:"evidence"} first, then {type:"delta"} chunks, then {type:"done"} or {type:"error"}.

import Anthropic from "@anthropic-ai/sdk";
import { evidenceForModel, toEvidence, type EngineResponse } from "@/lib/evidence";
import { systemPrompt } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const ENGINE = (process.env.ORDINAL_ENGINE_URL ?? "https://ordinal-production-c44e3ceb.up.railway.app").replace(/\/$/, "");
const MODEL = process.env.SCREEN_MODEL ?? "claude-haiku-5-5";
const SYSTEM = systemPrompt();

const RATE = new Map<string, number[]>();
const LIMIT = Number(process.env.RATE_LIMIT ?? 20);

function limited(ip: string): boolean {
  const now = Date.now(), hits = (RATE.get(ip) ?? []).filter((t) => now - t < 600_000);
  if (hits.length >= LIMIT) return true;
  RATE.set(ip, [...hits, now]);
  return false;
}

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as { question?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (question.length < 8 || question.length > 600) {
    return Response.json({ error: "Ask a full question, between 8 and 600 characters." }, { status: 400 });
  }
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) return Response.json({ error: "Too many questions. Try again in a few minutes." }, { status: 429 });
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "The server has no model key configured." }, { status: 500 });

  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        send({ type: "stage", stage: "graph" });
        const r = await fetch(`${ENGINE}/api/ask`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question, compare: true }),
          signal: AbortSignal.timeout(45_000),
        });
        if (!r.ok) {
          const detail = ((await r.json().catch(() => ({}))) as { detail?: unknown }).detail;
          throw new Error(typeof detail === "string" ? detail : `The graph engine answered ${r.status}.`);
        }
        const evidence = toEvidence((await r.json()) as EngineResponse);
        send({ type: "evidence", evidence });

        const t0 = Date.now();
        const client = new Anthropic();
        const msg = client.messages.stream({
          model: MODEL,
          max_tokens: 1800,
          system: SYSTEM,
          messages: [{ role: "user", content: evidenceForModel(evidence) }],
        });
        msg.on("text", (text) => send({ type: "delta", text }));
        const final = await msg.finalMessage();
        send({
          type: "done",
          screenMs: Date.now() - t0,
          tokensIn: final.usage.input_tokens,
          tokensOut: final.usage.output_tokens,
          stop: final.stop_reason,
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Answering failed.";
        send({ type: "error", message: message.includes("timeout") ? "The graph engine took too long. Try again." : message });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
