import { getCloudflareContext } from "@opennextjs/cloudflare";

type LegacyService = { fetch: (request: Request) => Promise<Response> };

export async function GET(request: Request) {
  const context = getCloudflareContext() as unknown as { env: { LEGACY_API?: LegacyService } };
  if (!context.env.LEGACY_API) {
    return Response.json(
      { error: "Order tracking is available on the live Avidezuri service." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const incoming = new URL(request.url);
  const target = new URL("/api/track-order", "https://avidezuri.com");
  target.search = incoming.search;
  const headers = new Headers({ accept: "application/json" });
  return context.env.LEGACY_API.fetch(new Request(target, { method: "GET", headers }));
}
