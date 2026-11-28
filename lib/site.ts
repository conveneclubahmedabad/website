// Public site details used by metadata, structured data, robots.txt, sitemap.xml and llms.txt.
// Set NEXT_PUBLIC_SITE_URL (or CONVENE_ORIGIN) to the public https origin before building for production.

function resolveSiteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.CONVENE_ORIGIN || "http://localhost:3000";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export const site = {
  name: "Convene Club",
  tagline: "Where ideas meet",
  title: "Convene Club — Where ideas meet | Startup community for founders & students",
  description:
    "Convene Club is a community in Ahmedabad where startup founders and students meet to share what they’re building, pitch ideas, and find mentorship.",
  shortDescription: "A community for startup founders and students to share what they’re building, pitch ideas, and find mentorship.",
  url: resolveSiteUrl(),
  locale: "en_IN",
  city: "Ahmedabad",
  region: "Gujarat",
  country: "IN",
  themeColor: "#100d18",
  /** Who can join right now; shown in the footer and llms.txt */
  membership: "Currently open to Nirma alumni",
  social: {
    whatsapp: "https://chat.whatsapp.com/B9FNnTv9E2pL8lyEAtuGei",
    linkedin: "https://www.linkedin.com/company/145518833",
    instagram: "https://www.instagram.com/conveneclubahmedabad/",
    reddit: "https://www.reddit.com/r/convenclubahmedabad/",
  },
  keywords: [
    "Convene Club",
    "startup community",
    "startup meetup",
    "founders meetup",
    "student entrepreneurs",
    "pitch ideas",
    "startup mentorship",
    "Ahmedabad startups",
    "Ahmedabad meetup",
    "Gujarat startup community",
  ],
} as const;

export const absoluteUrl = (path = "/") => new URL(path, site.url).toString();

/** Serialize JSON-LD safely for a <script> tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
