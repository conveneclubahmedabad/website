import { decemberMeetup, eventDate, eventTimeRange, listPublicEvents, type ClubEvent } from "@/lib/club-events";
import { absoluteUrl, site } from "@/lib/site";

// llms.txt — a plain Markdown summary for LLMs and AI agents (https://llmstxt.org).
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "UTC" });
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const eventLine = (event: ClubEvent) => {
  const when = [dateFormat.format(eventDate(event.date)), eventTimeRange(event)].filter(Boolean).join(", ");
  const where = [event.venue, event.address].filter(Boolean).map((part) => oneLine(part!)).join(", ");
  const details = [
    `When: ${when} (IST)`,
    where && `Where: ${where}${event.mapUrl ? ` (map: ${event.mapUrl})` : ""}`,
    event.access && `Who: ${oneLine(event.access)}`,
    event.speakers && `Speakers: ${oneLine(event.speakers)}`,
    event.entryFee !== undefined && `Entry: ${event.entryFee === 0 ? "free" : `₹${event.entryFee}`}`,
    event.registerUrl && event.id !== decemberMeetup.id && `Register: ${event.registerUrl}`,
  ].filter(Boolean).join(". ");
  return `- [${oneLine(event.title)}](${absoluteUrl("/#events")}): ${details}. ${oneLine(event.description)}`;
};

export async function GET() {
  const events = await listPublicEvents();
  const body = `# ${site.name}

> ${site.description}

${site.name} ("${site.tagline}") brings startup founders and students together in ${site.city}, ${site.region}, India. Founders talk about what they are building, students pitch ideas at any stage, and members connect one-on-one for mentorship.

Membership: ${site.membership}. Announcements happen in the WhatsApp community.

## What happens at Convene

- Hear how founders build: founders share the ideas behind their startups, what they've built, and how their companies work day to day.
- Pitch an idea: students bring an idea at any stage, talk it through, and hear how others would approach it.
- Find mentorship: connect one-on-one with a founder to ask questions and get perspective on a next step.

## Events

${events.length ? events.map(eventLine).join("\n") : "- No events are listed right now."}

## Links

- [Home](${absoluteUrl("/")}): Overview, upcoming events, and what happens at Convene
- [Club events](${absoluteUrl("/#events")}): Dates and details for every published event
- [About](${absoluteUrl("/#about")}): The three formats — founder talks, idea pitches, mentorship
- [WhatsApp community](${site.social.whatsapp}): Join for meetup announcements
- [LinkedIn](${site.social.linkedin}): Convene Club company page
- [Instagram](${site.social.instagram}): @conveneclubahmedabad
- [Reddit](${site.social.reddit}): r/convenclubahmedabad community discussions

## Optional

- [Sitemap](${absoluteUrl("/sitemap.xml")})
`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
