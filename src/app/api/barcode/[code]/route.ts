import { offBarcode } from "@/server/nutritionSources";

export async function GET(_req: Request, ctx: RouteContext<"/api/barcode/[code]">) {
  const { code } = await ctx.params;
  if (!/^\d{6,14}$/.test(code)) return Response.json({ error: "invalid barcode" }, { status: 400 });
  try {
    const product = await offBarcode(code);
    if (!product) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json({ product }, { headers: { "cache-control": "public, max-age=86400" } });
  } catch {
    return Response.json({ error: "lookup failed" }, { status: 502 });
  }
}
