import { connection } from "next/server";
import { readEventImage } from "@/lib/club-events";

export async function GET(_request: Request, { params }: RouteContext<"/event-images/[id]/[index]">) {
  await connection();
  const { id, index } = await params;
  const bytes = await readEventImage(id, index);
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
