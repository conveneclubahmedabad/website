import Image from "next/image";
import { Suspense } from "react";
import { ClubEventsTabs, type PublicEventItem } from "@/components/ClubEventsTabs";
import { ClubRevealCard, ClubScrollRevealProvider } from "@/components/ClubScrollReveal";
import { HeroScroll } from "@/components/ClubEffects";
import { FullLogo, Wordmark } from "@/components/Wordmark";
import { Users } from "lucide-react";
import { InstagramIcon, LinkedInIcon, RedditIcon, WhatsAppIcon } from "@/components/SocialIcons";
import {
  decemberMeetup,
  eventDate,
  eventImageUrl,
  eventIso,
  eventRegistrationUrl,
  eventTimeRange,
  getCachedTodayIst,
  listPublicEvents,
  type ClubEvent,
} from "@/lib/club-events";
import { absoluteUrl, jsonLd, site } from "@/lib/site";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

const activities = [
  {
    title: "Hear how founders build",
    description: "Founders share the ideas behind their startups, what they’ve built, and how their companies work day to day.",
    image: "/convene-meetup.webp",
    alt: "Illustration of founders and students sharing startup ideas at a meetup",
  },
  {
    title: "Pitch an idea",
    description: "Students can bring an idea at any stage, talk it through, and hear how others would approach it.",
    image: "/convene-pitch.webp",
    alt: "Illustration of a student presenting a prototype to a group",
  },
  {
    title: "Find mentorship",
    description: "Connect one-on-one with a founder to ask questions and get perspective on your next step.",
    image: "/convene-mentorship.webp",
    alt: "Illustration of a student and founder talking across a table",
  },
];

const organizationId = absoluteUrl("/#organization");

function eventJsonLd(events: ClubEvent[]) {
  return {
    "@context": "https://schema.org",
    "@graph": events.map((event) => {
      const registerUrl = event.id === decemberMeetup.id ? undefined : eventRegistrationUrl(event);
      return {
        "@type": "Event",
        "@id": absoluteUrl(`/#event-${event.id}`),
        name: event.title,
        description: event.description,
        startDate: eventIso(event.date, event.startTime),
        // Events are single-day: end on the same date (with the end time when one is set).
        endDate: eventIso(event.date, event.endTime),
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        url: absoluteUrl("/#events"),
        image: event.images.length > 0
          ? event.images.map((_, index) => absoluteUrl(eventImageUrl(event, index)))
          : [absoluteUrl(event.id === decemberMeetup.id ? "/convene-meetup.webp" : "/opengraph-image.jpg")],
        location: {
          "@type": "Place",
          name: event.venue || site.city,
          address: {
            "@type": "PostalAddress",
            ...(event.address ? { streetAddress: event.address } : {}),
            addressLocality: site.city, addressRegion: site.region, addressCountry: site.country,
          },
          ...(event.mapUrl ? { hasMap: event.mapUrl } : {}),
        },
        ...(event.access ? { audience: { "@type": "Audience", audienceType: event.access } } : {}),
        organizer: { "@type": "Organization", "@id": organizationId, name: site.name, url: absoluteUrl("/") },
        // Registration form when public; otherwise the events section (keeps members-only forms off Google).
        offers: {
          "@type": "Offer",
          url: registerUrl || absoluteUrl("/#events"),
          availability: "https://schema.org/InStock",
          ...(event.entryFee !== undefined ? { price: String(event.entryFee), priceCurrency: "INR" } : {}),
        },
        performer: event.speakers
          ? event.speakers.split(",").map((name) => name.trim()).filter(Boolean).map((name) => ({ "@type": "Person", name }))
          : { "@type": "Organization", "@id": organizationId, name: site.name, url: absoluteUrl("/") },
      };
    }),
  };
}

function toPublicEventItem(event: ClubEvent): PublicEventItem {
  const date = eventDate(event.date);
  return {
    event,
    imageUrls: event.images.map((_, index) => eventImageUrl(event, index)),
    registerUrl: eventRegistrationUrl(event),
    timeLabel: eventTimeRange(event),
    dateLabel: dateFormat.format(date),
    monthLabel: monthFormat.format(date),
    dayNumber: date.getUTCDate(),
    dateIso: eventIso(event.date, event.startTime),
    isSeed: event.id === decemberMeetup.id,
  };
}

async function Events() {
  const [events, today] = await Promise.all([listPublicEvents(), getCachedTodayIst()]);
  const items = events.map(toPublicEventItem);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(eventJsonLd(events)) }} />
      <ClubEventsTabs items={items} initialToday={today} whatsappUrl={site.social.whatsapp} />
    </>
  );
}

const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: site.name,
      url: absoluteUrl("/"),
      logo: { "@type": "ImageObject", url: absoluteUrl("/icon-512.png"), width: 512, height: 512 },
      description: site.description,
      slogan: site.tagline,
      sameAs: [site.social.linkedin, site.social.instagram, site.social.reddit],
      areaServed: { "@type": "City", name: site.city },
    },
    {
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: site.name,
      url: absoluteUrl("/"),
      description: site.shortDescription,
      inLanguage: "en-IN",
      publisher: { "@id": organizationId },
    },
    {
      "@type": "WebPage",
      "@id": absoluteUrl("/#webpage"),
      url: absoluteUrl("/"),
      name: site.title,
      description: site.description,
      isPartOf: { "@id": absoluteUrl("/#website") },
      about: { "@id": organizationId },
      primaryImageOfPage: { "@type": "ImageObject", url: absoluteUrl("/opengraph-image.jpg") },
      inLanguage: "en-IN",
    },
  ],
};

export default function Home() {
  return (
    <div className="club-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteJsonLd) }} />
      <a className="club-skip" href="#main">Skip to content</a>
      <header className="club-wrap club-header">
        <Wordmark />
        <nav aria-label="Main navigation">
          <a href="#events">Events</a>
          <a href="#about">About</a>
          <a href="#community">Community</a>
        </nav>
      </header>
      <main id="main">
        <ClubScrollRevealProvider>
          <HeroScroll />
          <section className="club-wrap club-section" id="events" aria-labelledby="events-heading">
            <div className="club-section-heading">
              <h2 id="events-heading">Club events</h2>
            </div>
            <Suspense fallback={<p className="club-event-loading" role="status">Loading club events…</p>}>
              <Events />
            </Suspense>
          </section>
          <section className="club-wrap club-section" id="about" aria-labelledby="about-heading">
            <div className="club-section-heading">
              <h2 id="about-heading">What happens at Convene</h2>
              <p>Meet founders, share your ideas, and learn from each other.</p>
            </div>
            <div className="club-activities">
              {activities.map((activity, index) => (
                <ClubRevealCard className="club-activity-card" stagger={index} key={activity.title}>
                  <figure>
                    <Image src={activity.image} alt={activity.alt} fill sizes="(max-width: 720px) 92vw, 360px" />
                    <figcaption>Illustration</figcaption>
                  </figure>
                  <h3>{activity.title}</h3>
                  <p>{activity.description}</p>
                </ClubRevealCard>
              ))}
            </div>
          </section>
        </ClubScrollRevealProvider>
      </main>
      <footer className="club-footer" id="community" aria-labelledby="community-heading">
        <div className="club-wrap club-footer-grid">
          <div className="club-footer-brand">
            <FullLogo />
            <p>Where ideas meet. Founders and students in {site.city} sharing what they build, pitching ideas, and finding mentors.</p>
            <p className="club-footer-note"><Users aria-hidden="true" />{site.membership}</p>
          </div>
          <div className="club-footer-community">
            <h2 id="community-heading">Join the community</h2>
            <p>Get meetup announcements and talk with members on WhatsApp.</p>
            <a className="club-button club-button--whatsapp" href={site.social.whatsapp} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon />Join on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
            </a>
            <ul className="club-social" aria-label="Convene Club on social media">
              <li><a href={site.social.linkedin} target="_blank" rel="noopener noreferrer"><LinkedInIcon /><span>LinkedIn</span></a></li>
              <li><a href={site.social.instagram} target="_blank" rel="noopener noreferrer"><InstagramIcon /><span>Instagram</span></a></li>
              <li><a href={site.social.reddit} target="_blank" rel="noopener noreferrer"><RedditIcon /><span>Reddit</span></a></li>
            </ul>
          </div>
          <nav className="club-footer-links" aria-label="Footer">
            <h2>Explore</h2>
            <ul>
              <li><a href="#events">Club events</a></li>
              <li><a href="#about">What happens at Convene</a></li>
              <li><a href={site.social.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp community</a></li>
              <li><a href={site.social.reddit} target="_blank" rel="noopener noreferrer">Reddit community</a></li>
            </ul>
          </nav>
        </div>
        <div className="club-wrap club-footer-bottom">
          <p>© Convene Club · {site.city}, {site.region}</p>
        </div>
      </footer>
    </div>
  );
}
