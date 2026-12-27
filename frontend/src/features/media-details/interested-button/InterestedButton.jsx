import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Flame } from "lucide-react";
import { useInterested } from "../../../context/InterestedContext";
import "./interestedButton.css";

const SPARKS = [-70, -42, -14, 14, 42, 70];

export default function InterestedButton({
  mediaId,
  tmdbType,
  mediaType,
  title,
  posterPath,
  releaseDate,
}) {
  const {
    interestMap,
    interestLoadingMap,
    fetchInterestStatus,
    toggleInterest,
  } = useInterested();
  const [burst, setBurst] = useState(0);
  const [message, setMessage] = useState("");
  const reduceMotion = useReducedMotion();
  const key = `${tmdbType}-${mediaId}`;
  const interested = Boolean(interestMap[key]);
  const busy = interestLoadingMap[key] !== false &&
    interestLoadingMap[key] !== undefined;

  useEffect(() => {
    const controller = new AbortController();
    setBurst(0);
    setMessage("");
    fetchInterestStatus(tmdbType, mediaId, controller.signal).catch((err) => {
      if (err.code !== "ERR_CANCELED") setMessage("Could not load interest.");
    });

    return () => controller.abort();
  }, [tmdbType, mediaId, fetchInterestStatus]);

  const toggle = async () => {
    const next = !interested;
    setBurst((n) => (next ? n + 1 : 0));
    setMessage("");

    try {
      await toggleInterest({
        tmdbType,
        tmdbId: mediaId,
        mediaType,
        title,
        posterPath,
        releaseDate,
      });
    } catch (err) {
      setBurst(0);
      setMessage(
        err.response?.status === 401
          ? "Sign in to mark your interest."
          : "Could not save. Please try again.",
      );
    }
  };

  return (
    <div className="interest">
      <motion.button
        type="button"
        className={`interest-btn${interested ? " is-on" : ""}`}
        onClick={toggle}
        disabled={busy}
        aria-pressed={interested}
        aria-label={
          interested ? "Remove interested" : "Mark as interested"
        }
        title={interested ? "Interested" : "Mark as interested"}
        whileTap={reduceMotion ? undefined : { scale: 0.95 }}
      >
        <span className="interest-embers" aria-hidden="true" />
        <Flame
          className="interest-flame"
          size={19}
          fill={interested ? "currentColor" : "none"}
          aria-hidden="true"
        />
      </motion.button>

      {burst > 0 && !reduceMotion && (
        <span key={burst} className="interest-burst" aria-hidden="true">
          {SPARKS.map((x, i) => (
            <motion.i
              key={x}
              initial={{ x: 0, y: 0, opacity: 1 }}
              animate={{ x, y: i % 2 ? -46 : -32, opacity: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          ))}
        </span>
      )}

      {message && (
        <p className="interest-message" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
