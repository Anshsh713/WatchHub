import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import API from "../../services/axiosApi";
import RatingChart from "../../components/common/RatingChart";
import { RATINGS, getRatingConfig } from "../../utils/ratingConfig";
import { getRegion } from "../../utils/releaseDate";
import { formatDate } from "./formatDate";
import "./episodeDrawer.css";

const SIZE = 50;

// The most chosen rating of an episode.
const topRating = ({ total, counts }) =>
  total ? getRatingConfig(Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0])) : null;

export default function EpisodeDrawer({ showId, season, title, onClose }) {
  const [episodes, setEpisodes] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [range, setRange] = useState(0);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    API.get(`/reviews/episodes/${showId}/${season}`, { params: { region: getRegion() } })
      .then((res) => active && setEpisodes(res.data))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [showId, season, attempt]);

  // Esc closes the popup first, then the drawer.
  useEffect(() => {
    const close = (event) => {
      if (event.key !== "Escape") return;
      if (selected) setSelected(null);
      else onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selected, onClose]);

  const current = episodes?.find((e) => e.number === selected);
  const ranges = Math.ceil((episodes?.length || 0) / SIZE);

  const rate = async (rating) => {
    setSaving(true);
    setMessage("");
    try {
      const res = await API.put(`/reviews/episodes/${showId}/${season}/${selected}`, {
        rating,
        region: getRegion(),
      });
      setEpisodes((list) => list.map((e) => (e.number === selected ? { ...e, ...res.data } : e)));
    } catch (error) {
      setMessage(
        error.response?.status === 401 ? "Log in to rate episodes." : "Couldn’t save your rating.",
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="ep-backdrop" onClick={onClose}>
      <aside className="ep-drawer" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>{title}</h3>
          <button type="button" aria-label="Close episodes" onClick={onClose}>✕</button>
        </header>

        {ranges > 1 && (
          <select value={range} onChange={(e) => setRange(Number(e.target.value))} aria-label="Episode range">
            {Array.from({ length: ranges }, (_, i) => (
              <option key={i} value={i}>
                Episodes {episodes[i * SIZE].number}–
                {episodes[Math.min((i + 1) * SIZE, episodes.length) - 1].number}
              </option>
            ))}
          </select>
        )}

        {failed ? (
          <p>
            Couldn’t load episodes.{" "}
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
          </p>
        ) : !episodes ? (
          <p>Loading episodes…</p>
        ) : !episodes.length ? (
          <p>No episodes listed yet.</p>
        ) : (
          <ul>
            {episodes.slice(range * SIZE, (range + 1) * SIZE).map((e) => {
              const top = topRating(e);
              return (
                <li key={e.number}>
                  <button
                    type="button"
                    disabled={!e.aired}
                    onClick={() => {
                      setMessage("");
                      setSelected(e.number);
                    }}
                  >
                    <b>E{e.number}</b>
                    <span>
                      {e.name}
                      <small>
                        {e.airDate ? formatDate(e.airDate) : "Date not announced"}
                        {!e.aired && " · Not aired yet"}
                      </small>
                    </span>
                    {top && <em title={`${e.total} ratings`}>{top.icon} {e.total}</em>}
                    {e.myRating && <i title="You rated this">✓</i>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {current && (
        <div
          className="ep-popup-wrap"
          onClick={(e) => {
            e.stopPropagation();
            setSelected(null);
          }}
        >
          <div className="ep-popup" role="dialog" aria-label={current.name} onClick={(e) => e.stopPropagation()}>
            <header>
              <h4>E{current.number} · {current.name}</h4>
              <button type="button" aria-label="Close" onClick={() => setSelected(null)}>✕</button>
            </header>
            <RatingChart key={current.number} stats={current.stats} counts={current.counts} total={current.total} />
            <p>
              {current.myRating
                ? `Your rating: ${getRatingConfig(current.myRating)?.label}`
                : "How was this episode?"}
            </p>
            <div className="ep-emojis">
              {RATINGS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={saving}
                  className={Number(current.myRating) === Number(r.id) ? "active" : ""}
                  onClick={() => rate(r.id)}
                >
                  <span>{r.icon}</span>
                  <small>{r.label}</small>
                </button>
              ))}
            </div>
            {current.myRating && (
              <button type="button" className="ep-remove" disabled={saving} onClick={() => rate(null)}>
                Remove my rating
              </button>
            )}
            {message && <p role="alert">{message}</p>}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
