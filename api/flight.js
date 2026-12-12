import { loadFlight } from "../server/load.js";

export async function GET() {
  try {
    return Response.json(await loadFlight(), {
      headers: { "cache-control": "public, max-age=60" },
    });
  } catch {
    return Response.json({ error: "Live flight data is unavailable." }, { status: 502 });
  }
}
