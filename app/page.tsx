import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClubRevealCard, ClubScrollRevealProvider } from "@/components/ClubScrollReveal";
import { HeroScroll } from "@/components/ClubEffects";
import { decemberMeetup, eventDate, listEvents, type ClubEvent } from "@/lib/club-events";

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
  return (
    <ClubRevealCard className="club-event" stagger={stagger}>
      {event.id === decemberMeetup.id ? (
        <figure className="club-event-cover">
          <Image src="/convene-meetup.webp" alt="Illustration of founders and students sharing startup ideas at a meetup"
            fill sizes="(max-width: 720px) 92vw, 600px" />
          <figcaption>Illustration</figcaption>
        </figure>
      ) : event.images.length > 0 && (
        <div className={event.images.length > 1 ? "club-event-gallery" : undefined}>
          {event.images.map(({ alt }, index) => (
            <figure className="club-event-cover" key={index}>
              <Image src={`/event-images/${event.id}/${index}`} alt={alt}
                fill unoptimized sizes="(max-width: 720px) 92vw, 600px" />
            </figure>
          ))}
        </div>
      )}
      <div className="club-event-copy">
        <div className="club-event-date" aria-hidden="true">
          <span>{monthFormat.format(date)}</span>
          <strong>{date.getUTCDate()}</strong>
        </div>
        <time className="club-kicker" dateTime={event.date}>{dateFormat.format(date)}</time>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        {event.id === decemberMeetup.id && (
          <a className="club-button club-event-register" href="https://forms.gle/XXEV6Vo29oCNKLPs9" target="_blank" rel="noopener noreferrer">
            Register for the meetup
          </a>
        )}
      </div>
    </ClubRevealCard>
  );
}

async function Events() {
  await connection();
  return (await listEvents()).map((event, index) => <MeetupCard event={event} stagger={index} key={event.id} />);
}

export default function Home() {
  return (
    <div className="club-shell">
      <a className="club-skip" href="#main">Skip to content</a>
      <header className="club-wrap club-header">
        <Link className="club-wordmark" href="/">
          <Image src="/convene-logo.png" alt="" width={32} height={32} />
          <span className="club-wordmark-name">Convene Club</span>
        </Link>
        <nav aria-label="Main navigation">
          <a href="#about">About</a>
          <a href="#events">Events</a>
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
      <footer className="club-wrap club-footer">
        <Link className="club-wordmark" href="/">
          <Image src="/convene-logo.png" alt="" width={32} height={32} />
          <span className="club-wordmark-name">Convene Club</span>
        </Link>
        <Link href="/admin" prefetch={false}>Event manager</Link>
      </footer>
    </div>
  );
}
