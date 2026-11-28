import type { MetadataRoute } from "next";
import { eventImageUrl, listPublicEvents } from "@/lib/club-events";
import { absoluteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const events = await listPublicEvents();
  const updated = events.map((event) => event.updatedAt).filter(Boolean).sort().at(-1);
  return [
    {
      url: absoluteUrl("/"),
      lastModified: updated ? new Date(updated) : undefined,
      changeFrequency: "weekly",
      priority: 1,
      images: [
        "/convene-cover.webp",
        "/convene-meetup.webp",
        "/convene-pitch.webp",
        "/convene-mentorship.webp",
        ...events.flatMap((event) => event.images.map((_, index) => eventImageUrl(event, index))),
      ].map((path) => absoluteUrl(path)),
    },
  ];
}
