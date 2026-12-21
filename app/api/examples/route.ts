// GET /api/examples: example questions from the engine's development split (never its test split).

const ENGINE = (process.env.ORDINAL_ENGINE_URL ?? "https://ordinal-production-c44e3ceb.up.railway.app").replace(/\/$/, "");

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const r = await fetch(`${ENGINE}/api/examples`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(String(r.status));
    const xs = (await r.json()) as { question: string; type: string }[];
    return Response.json(xs.map(({ question, type }) => ({ question, type })));
  } catch {
    return Response.json([], { status: 502 });
  }
}
