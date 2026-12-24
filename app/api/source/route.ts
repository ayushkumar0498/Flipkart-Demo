import { identity } from "../store/access";
import { bundle } from "../../../private/download";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (!(await identity(req)).admin) {
    return new Response("Owner access required.", { status: 403, headers });
  }
  headers.set("Content-Type", "application/zip");
  headers.set("Content-Disposition", 'attachment; filename="Flipkart-Demo.zip"');
  return new Response(
    Uint8Array.from(atob(bundle), (c) => c.charCodeAt(0)),
    { headers },
  );
}
