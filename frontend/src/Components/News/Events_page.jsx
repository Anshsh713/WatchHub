import React, { useEffect } from "react";
import { useEvent } from "../../Context/EventContext.jsx";
import { useLocationContext } from "../../Context/LocationContext.jsx";
import { Calendar, MapPin, ArrowRight } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import VideoLoader from "../../Components/Common/VideoLoader.jsx";
import "../../features/news/mainNews.css";

export default function EventsPage({ category = "all", searchQuery = "" }) {
  const { events, loading, error, fetchEvents } = useEvent();
  const { userLocation } = useLocationContext();
  const country = userLocation?.country || "";

  useEffect(() => {
    fetchEvents({ category, search: searchQuery, page: 1, country });
  }, [category, searchQuery, country, fetchEvents]);

  if (loading) {
    return (
      <div className="Main-box">
        <AnimatePresence>
          <VideoLoader />
        </AnimatePresence>
      </div>
    );
  }

  if (error) {
    return <p className="news-empty">Error loading events: {error.message}</p>;
  }

  if (events.length === 0) {
    return <p className="news-empty">No upcoming events found.</p>;
  }

  return (
    <>
      <div className="news-grid">
        {events.map((event) => {
          const start = event.startAt ? new Date(event.startAt) : null;
          const isLive = Boolean(event.liveNow);
          const dateLabel = isLive
            ? "🔴 LIVE NOW"
            : start
              ? start.toLocaleDateString()
              : event.date || "Upcoming";

          return (
            <div
              className={`news-card border-${event.category || "movie"}`}
              key={event.id || event._id}
            >
              <div className="news-image-wrapper">
                <img
                  src={event.image}
                  alt={event.title}
                  className="news-image"
                  loading="lazy"
                />
                <span
                  className={`news-card-badge badge-${event.category || "movie"}`}
                >
                  {(event.category || "event").toUpperCase()}
                </span>
              </div>
              <div className="news-content">
                <div className="news-meta-top">
                  <div className="news-meta-left">
                    <Calendar size={16} />
                    <span className="news-date">{dateLabel}</span>
                  </div>
                </div>
                <h3 className="news-title">{event.title}</h3>
                <p className="news-description">{event.description}</p>

                <div className="news-card-footer">
                  <span className="news-author">
                    <MapPin size={13} /> {event.location}
                  </span>
                  <a
                    href={event.link}
                    target="_blank"
                    rel="noreferrer"
                    className="read-more-link"
                  >
                    View Event <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
