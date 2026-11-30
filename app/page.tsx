import Image from "next/image";
import { Suspense } from "react";
import { ClubRevealCard, ClubScrollRevealProvider } from "@/components/ClubScrollReveal";
import { HeroScroll } from "@/components/ClubEffects";
import { FullLogo, Wordmark } from "@/components/Wordmark";
import { Clock, MapPin, Mic, Ticket, Users } from "lucide-react";
import { InstagramIcon, LinkedInIcon, RedditIcon, WhatsAppIcon } from "@/components/SocialIcons";
import { decemberMeetup, eventDate, eventImageUrl, eventIso, eventRegistrationUrl, eventTimeRange, listPublicEvents, type ClubEvent } from "@/lib/club-events";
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

function MeetupCard({ event, stagger }: { event: ClubEvent; stagger: number }) {
  const date = eventDate(event.date);
  const time = eventTimeRange(event);
  const registerUrl = eventRegistrationUrl(event);
  return (
    <ClubRevealCard className="club-event" stagger={stagger}>
      {event.images.length > 0 ? (
        <div className={event.images.length > 1 ? "club-event-gallery" : undefined}>
          {event.images.map(({ alt }, index) => (
            <figure className="club-event-cover" key={index}>
              <Image src={eventImageUrl(event, index)} alt={alt}
                fill sizes={event.images.length > 1 && index > 0 ? "(max-width: 720px) 46vw, 300px" : "(max-width: 720px) 92vw, 600px"} />
            </figure>
          ))}
        </div>
      ) : event.id === decemberMeetup.id && (
        <figure className="club-event-cover">
          <Image src="/convene-meetup.webp" alt="Illustration of founders and students sharing startup ideas at a meetup"
            fill sizes="(max-width: 720px) 92vw, 600px" />
          <figcaption>Illustration</figcaption>
        </figure>
      )}
      <div className="club-event-copy">
        <div className="club-event-date" aria-hidden="true">
          <span>{monthFormat.format(date)}</span>
          <strong>{date.getUTCDate()}</strong>
        </div>
        <time className="club-kicker" dateTime={eventIso(event.date, event.startTime)}>{dateFormat.format(date)}</time>
        <h3>{event.title}</h3>
        {(time || event.venue || event.access || event.speakers || event.entryFee !== undefined) && (
          <ul className="club-event-meta">
            {time && <li><Clock aria-hidden="true" /><span>{time}</span></li>}
            {event.venue && (
              <li>
                <MapPin aria-hidden="true" />
                <span>
                  {event.venue}{event.address && <span className="club-event-address">{event.address}</span>}
                  {event.mapUrl && <a className="club-event-map" href={event.mapUrl} target="_blank" rel="noopener noreferrer">Open in Maps<span className="sr-only"> (opens in a new tab)</span></a>}
                </span>
              </li>
            )}
            {event.speakers && <li><Mic aria-hidden="true" /><span>{event.speakers}</span></li>}
            {event.entryFee !== undefined && <li><Ticket aria-hidden="true" /><span>{event.entryFee === 0 ? "Free entry" : `Entry ₹${event.entryFee.toLocaleString("en-IN")}`}</span></li>}
            {event.access && <li className="club-event-access"><Users aria-hidden="true" /><span>{event.access}</span></li>}
          </ul>
        )}
        <p>{event.description}</p>
        <div className="club-event-actions">
          {registerUrl && event.id !== decemberMeetup.id && (
            <a className="club-button" href={registerUrl} target="_blank" rel="noopener noreferrer">Register<span className="sr-only"> for {event.title} (opens in a new tab)</span></a>
          )}
          {!event.venue && event.mapUrl && (
            <a className="club-button club-button--ghost" href={event.mapUrl} target="_blank" rel="noopener noreferrer"><MapPin aria-hidden="true" />Open in Maps</a>
          )}
          <a className="club-button club-button--ghost" href={site.social.whatsapp} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon />Get updates on WhatsApp
          </a>
        </div>
      </div>
    </ClubRevealCard>
  );
}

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

async function Events() {
  const events = await listPublicEvents();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(eventJsonLd(events)) }} />
      {events.length ? events.map((event, index) => <MeetupCard event={event} stagger={index} key={event.id} />) : (
        <div className="club-event-empty">
          <p>No events are scheduled right now. Join the WhatsApp community to hear about the next one first.</p>
          <a className="club-button club-button--whatsapp" href={site.social.whatsapp} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />Join on WhatsApp</a>
        </div>
      )}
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
          <a href="#about">About</a>
          <a href="#events">Events</a>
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
            <div className="club-event-list">
              <Suspense fallback={<p className="club-event-loading" role="status">Loading club events…</p>}>
                <Events />
              </Suspense>
            </div>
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
