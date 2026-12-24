import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Flame } from "lucide-react";
import API from "../../../Services/Axios_api";
import "./InterestedButton.css";

const SPARKS = [-70, -42, -14, 14, 42, 70];

export default function InterestedButton({
  mediaId,
  tmdbType,
  mediaType,
  title,
  posterPath,
  releaseDate,
}) {
  const [interested, setInterested] = useState(false);
  const [busy, setBusy] = useState(true);
  const [burst, setBurst] = useState(0);
  const [message, setMessage] = useState("");
  const reduceMotion = useReducedMotion();
  const url = `/interested/${tmdbType}/${mediaId}`;

  useEffect(() => {
    const controller = new AbortController();
    setInterested(false);
    setBurst(0);
    setMessage("");
    setBusy(true);

    API.get(url, { signal: controller.signal })
      .then(({ data }) => {
        setInterested(Boolean(data.interested));
        setBusy(false);
      })
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") setBusy(false);
      });

    return () => controller.abort();
  }, [url]);

  const toggle = async () => {
    const next = !interested;
    setInterested(next); // update at once, undo if the request fails
    setBurst((n) => (next ? n + 1 : 0));
    setMessage("");
    setBusy(true);

    try {
      if (next) {
        await API.put(url, { mediaType, title, posterPath, releaseDate });
      } else {
        await API.delete(url);
      }
    } catch (err) {
      setInterested(!next);
      setBurst(0);
      setMessage(
        err.response?.status === 401
          ? "Sign in to mark your interest."
          : "Could not save. Please try again.",
      );
    } finally {
      setBusy(false);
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
