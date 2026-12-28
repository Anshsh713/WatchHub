import { useEffect, useState } from "react";
import API from "../../services/axiosApi";
import { useWatchList } from "../../context/WatchListContext";
import { formatDate } from "./formatDate";
import { getToday } from "../../utils/releaseDate";

export default function ContinueWatching({ media, seasons = [], nextEpisode, lastEpisode }) {
  const { fetchWatchlistItem, addToWatchlist } = useWatchList();
  const [item, setItem] = useState(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const { tmdbId, mediaType } = media;

  useEffect(() => {
    let active = true;
    setItem(null);
    setMessage("");
    fetchWatchlistItem(tmdbId, mediaType).then((found) => active && setItem(found || null));
    return () => {
      active = false;
    };
  }, [tmdbId, mediaType, fetchWatchlistItem]);

  if (!seasons.length) return null;

  const { season, episode } = item?.progress || {};
  const current = seasons.find((s) => s.season_number === season);
  let next = { season: seasons[0].season_number, episode: 1 };
  if (current && episode) {
    next =
      episode < current.episode_count
        ? { season, episode: episode + 1 }
        : { season: seasons.find((s) => s.season_number > season)?.season_number, episode: 1 };
  }
  // Only offer episodes that have already aired.
  const aired =
    next.season &&
    lastEpisode &&
    (next.season < lastEpisode.season_number ||
      (next.season === lastEpisode.season_number && next.episode <= lastEpisode.episode_number));

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      if (!item) await addToWatchlist({ ...media, status: "watching" });
      const res = await API.patch(`/watchlist/${mediaType}/${tmdbId}`, {
        status: "watching",
        progress: next,
      });
      setItem(res.data.item || { progress: next });
    } catch (error) {
      setMessage(
        error.message === "Authentication required"
          ? "Log in to track your progress."
          : "Couldn’t save. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="continue-card">
      <h2>Where to continue</h2>
      <p>{episode ? `You watched Season ${season}, Episode ${episode}.` : "Not started yet."}</p>
      {aired ? (
        <button type="button" className="extra-btn" onClick={save} disabled={saving}>
          {saving ? "Saving…" : `Mark S${next.season} E${next.episode} watched`}
        </button>
      ) : (
        <p>You’re up to date.</p>
      )}
      {nextEpisode?.air_date >= getToday() && (
        <p>
          Next episode: S{nextEpisode.season_number} E{nextEpisode.episode_number} on{" "}
          {formatDate(nextEpisode.air_date)}
        </p>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
