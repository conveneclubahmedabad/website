"use client";

import Image from "next/image";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Clock, FileText, Images, MapPin, Mic, Ticket, Users, X } from "lucide-react";
import { ClubRevealCard } from "@/components/ClubScrollReveal";
import { WhatsAppIcon } from "@/components/SocialIcons";
import type { ClubEvent } from "@/lib/club-events";

export type PublicEventItem = {
  event: ClubEvent;
  imageUrls: string[];
  registerUrl?: string;
  timeLabel: string;
  dateLabel: string;
  monthLabel: string;
  dayNumber: number;
  dateIso: string;
  isSeed: boolean;
};

type EventCategory = "upcoming" | "past";
type CardTab = "description" | "photos";

function EventLightbox({
  images,
  imageUrls,
  index,
  eventTitle,
  onClose,
  onChange,
}: {
  images: ClubEvent["images"];
  imageUrls: string[];
  index: number;
  eventTitle: string;
  onClose: () => void;
  onChange: (nextIndex: number) => void;
}) {
  const total = imageUrls.length;
  const currentUrl = imageUrls[index];
  const currentAlt = images[index]?.alt ?? `${eventTitle} photo ${index + 1}`;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft") onChange((index - 1 + total) % total);
      else if (event.key === "ArrowRight") onChange((index + 1) % total);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, total, onClose, onChange]);

  return (
    <div
      className="club-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${eventTitle} photo ${index + 1} of ${total}`}
      onClick={onClose}
    >
      <div className="club-lightbox-inner" onClick={(event) => event.stopPropagation()}>
        <div className="club-lightbox-bar">
          <span className="club-lightbox-count">
            {index + 1} / {total}
          </span>
          <button type="button" className="club-lightbox-close" onClick={onClose} aria-label="Close photo viewer">
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="club-lightbox-stage">
          {total > 1 && (
            <button
              type="button"
              className="club-lightbox-nav club-lightbox-nav--prev"
              onClick={() => onChange((index - 1 + total) % total)}
              aria-label="Previous photo"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
          )}
          <div className="club-lightbox-media">
            <Image
              src={currentUrl}
              alt={currentAlt}
              fill
              sizes="92vw"
              priority
              style={{ objectFit: "contain" }}
            />
          </div>
          {total > 1 && (
            <button
              type="button"
              className="club-lightbox-nav club-lightbox-nav--next"
              onClick={() => onChange((index + 1) % total)}
              aria-label="Next photo"
            >
              <ChevronRight aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MeetupCard({
  item,
  stagger,
  isPast,
  whatsappUrl,
}: {
  item: PublicEventItem;
  stagger: number;
  isPast: boolean;
  whatsappUrl: string;
}) {
  const { event, imageUrls, registerUrl, timeLabel, dateLabel, monthLabel, dayNumber, dateIso, isSeed } = item;
  const [cardTab, setCardTab] = useState<CardTab>("description");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const baseId = useId();

  const descTabId = `${baseId}-tab-description`;
  const photosTabId = `${baseId}-tab-photos`;
  const descPanelId = `${baseId}-panel-description`;
  const photosPanelId = `${baseId}-panel-photos`;

  const previewCount = Math.min(imageUrls.length, 3);
  const extraCount = imageUrls.length - previewCount;

  return (
    <ClubRevealCard
      className={`club-event${cardTab === "photos" ? " club-event--photos-open" : ""}`}
      stagger={stagger}
    >
      {cardTab === "description" && (
        imageUrls.length > 0 ? (
          <div className={previewCount > 1 ? "club-event-gallery" : undefined}>
            {imageUrls.slice(0, previewCount).map((url, index) => {
              const alt = event.images[index]?.alt ?? `${event.title} photo ${index + 1}`;
              const showMoreOverlay = extraCount > 0 && index === previewCount - 1;
              return (
                <figure className="club-event-cover club-event-cover--interactive" key={url + index}>
                  <button
                    type="button"
                    className="club-event-cover-btn"
                    onClick={() => (showMoreOverlay ? setCardTab("photos") : setLightboxIndex(index))}
                    aria-label={showMoreOverlay ? `View all ${imageUrls.length} photos of ${event.title}` : `Open photo: ${alt}`}
                  >
                    <Image
                      src={url}
                      alt={alt}
                      fill
                      sizes={
                        previewCount > 1 && index > 0
                          ? "(max-width: 720px) 46vw, 300px"
                          : "(max-width: 720px) 92vw, 600px"
                      }
                    />
                    {showMoreOverlay && (
                      <span className="club-event-cover-more">+{extraCount} more photos</span>
                    )}
                  </button>
                </figure>
              );
            })}
          </div>
        ) : isSeed ? (
          <figure className="club-event-cover">
            <Image
              src="/convene-meetup.webp"
              alt="Illustration of founders and students sharing startup ideas at a meetup"
              fill
              sizes="(max-width: 720px) 92vw, 600px"
            />
            <figcaption>Illustration</figcaption>
          </figure>
        ) : null
      )}

      <div className="club-event-copy">
        <div className="club-event-header-row">
          <div className="club-event-date" aria-hidden="true">
            <span>{monthLabel}</span>
            <strong>{dayNumber}</strong>
          </div>
          {isPast && <span className="club-event-status-badge">Past event</span>}
        </div>
        <time className="club-kicker" dateTime={dateIso}>{dateLabel}</time>
        <h3>{event.title}</h3>

        {(timeLabel || event.venue || event.access || event.speakers || event.entryFee !== undefined) && (
          <ul className="club-event-meta">
            {timeLabel && <li><Clock aria-hidden="true" /><span>{timeLabel}</span></li>}
            {event.venue && (
              <li>
                <MapPin aria-hidden="true" />
                <span>
                  {event.venue}{event.address && <span className="club-event-address">{event.address}</span>}
                  {event.mapUrl && (
                    <a className="club-event-map" href={event.mapUrl} target="_blank" rel="noopener noreferrer">
                      Open in Maps<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </span>
              </li>
            )}
            {event.speakers && <li><Mic aria-hidden="true" /><span>{event.speakers}</span></li>}
            {event.entryFee !== undefined && <li><Ticket aria-hidden="true" /><span>{event.entryFee === 0 ? "Free entry" : `Entry ₹${event.entryFee.toLocaleString("en-IN")}`}</span></li>}
            {event.access && <li className="club-event-access"><Users aria-hidden="true" /><span>{event.access}</span></li>}
          </ul>
        )}

        <div className="club-event-subtabs" role="tablist" aria-label={`${event.title} details`}>
          <button
            type="button"
            role="tab"
            id={descTabId}
            aria-selected={cardTab === "description"}
            aria-controls={descPanelId}
            className={`club-event-subtab${cardTab === "description" ? " is-active" : ""}`}
            onClick={() => setCardTab("description")}
          >
            <FileText aria-hidden="true" />
            <span>Description</span>
          </button>
          <button
            type="button"
            role="tab"
            id={photosTabId}
            aria-selected={cardTab === "photos"}
            aria-controls={photosPanelId}
            className={`club-event-subtab${cardTab === "photos" ? " is-active" : ""}`}
            onClick={() => setCardTab("photos")}
          >
            <Images aria-hidden="true" />
            <span>Photos</span>
            <span className="club-tab-count">{imageUrls.length}</span>
          </button>
        </div>

        <div
          role="tabpanel"
          id={descPanelId}
          aria-labelledby={descTabId}
          hidden={cardTab !== "description"}
          className="club-event-tabpanel"
        >
          <p>{event.description}</p>
          <div className="club-event-actions">
            {!isPast && registerUrl && !isSeed && (
              <a className="club-button" href={registerUrl} target="_blank" rel="noopener noreferrer">
                Register<span className="sr-only"> for {event.title} (opens in a new tab)</span>
              </a>
            )}
            {!event.venue && event.mapUrl && (
              <a className="club-button club-button--ghost" href={event.mapUrl} target="_blank" rel="noopener noreferrer">
                <MapPin aria-hidden="true" />Open in Maps
              </a>
            )}
            <a className="club-button club-button--ghost" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon />Get updates on WhatsApp
            </a>
            {imageUrls.length > 0 && (
              <button type="button" className="club-button club-button--ghost" onClick={() => setCardTab("photos")}>
                <Images aria-hidden="true" />View photos ({imageUrls.length})
              </button>
            )}
          </div>
        </div>

        <div
          role="tabpanel"
          id={photosPanelId}
          aria-labelledby={photosTabId}
          hidden={cardTab !== "photos"}
          className="club-event-tabpanel"
        >
          {imageUrls.length > 0 ? (
            <div className="club-event-photos-grid">
              {imageUrls.map((url, index) => {
                const alt = event.images[index]?.alt ?? `${event.title} photo ${index + 1}`;
                return (
                  <figure className="club-event-photo-card" key={url + index}>
                    <button
                      type="button"
                      className="club-event-photo-btn"
                      onClick={() => setLightboxIndex(index)}
                      aria-label={`View photo ${index + 1} of ${imageUrls.length}: ${alt}`}
                    >
                      <Image
                        src={url}
                        alt={alt}
                        fill
                        sizes="(max-width: 640px) 92vw, (max-width: 960px) 45vw, 340px"
                      />
                    </button>
                  </figure>
                );
              })}
            </div>
          ) : (
            <p className="club-event-photos-empty">Photos from this event haven’t been added yet.</p>
          )}
        </div>
      </div>

      {lightboxIndex !== null && imageUrls.length > 0 && (
        <EventLightbox
          images={event.images}
          imageUrls={imageUrls}
          index={lightboxIndex}
          eventTitle={event.title}
          onClose={() => setLightboxIndex(null)}
          onChange={setLightboxIndex}
        />
      )}
    </ClubRevealCard>
  );
}

const subscribeNoop = () => () => {};
const getClientTodayIst = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export function ClubEventsTabs({
  items,
  initialToday,
  whatsappUrl,
}: {
  items: PublicEventItem[];
  initialToday: string;
  whatsappUrl: string;
}) {
  const today = useSyncExternalStore(subscribeNoop, getClientTodayIst, () => initialToday);
  const upcoming = items.filter((item) => item.event.date >= today);
  const past = items.filter((item) => item.event.date < today).reverse();

  const [category, setCategory] = useState<EventCategory>(() =>
    upcoming.length > 0 ? "upcoming" : past.length > 0 ? "past" : "upcoming",
  );

  const activeList = category === "upcoming" ? upcoming : past;

  return (
    <div className="club-events-browser">
      <div className="club-events-tabs" role="tablist" aria-label="Event schedule">
        <button
          type="button"
          role="tab"
          id="events-tab-upcoming"
          aria-selected={category === "upcoming"}
          aria-controls="events-panel-upcoming"
          className={`club-events-tab${category === "upcoming" ? " is-active" : ""}`}
          onClick={() => setCategory("upcoming")}
        >
          <span>Upcoming Events</span>
          <span className="club-tab-count">{upcoming.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="events-tab-past"
          aria-selected={category === "past"}
          aria-controls="events-panel-past"
          className={`club-events-tab${category === "past" ? " is-active" : ""}`}
          onClick={() => setCategory("past")}
        >
          <span>Past Events</span>
          <span className="club-tab-count">{past.length}</span>
        </button>
      </div>

      <div
        role="tabpanel"
        id={`events-panel-${category}`}
        aria-labelledby={`events-tab-${category}`}
        className="club-event-list"
      >
        {activeList.length > 0 ? (
          activeList.map((item, index) => (
            <MeetupCard
              key={item.event.id}
              item={item}
              stagger={index}
              isPast={category === "past"}
              whatsappUrl={whatsappUrl}
            />
          ))
        ) : category === "upcoming" ? (
          <div className="club-event-empty">
            <p>No upcoming events are scheduled right now. Join the WhatsApp community to hear about the next one first.</p>
            <div className="club-event-actions">
              <a className="club-button club-button--whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon />Join on WhatsApp
              </a>
              {past.length > 0 && (
                <button type="button" className="club-button club-button--ghost" onClick={() => setCategory("past")}>
                  Browse Past Events ({past.length})
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="club-event-empty">
            <p>No past events are listed yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
