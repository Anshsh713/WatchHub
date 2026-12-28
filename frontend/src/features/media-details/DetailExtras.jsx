import { useState } from "react";
import { Play, Share2 } from "lucide-react";
import "./detailExtras.css";

export function Overview({ text }) {
  const [open, setOpen] = useState(false);
  const long = text?.length > 320;
  return (
    <>
      <p className={long && !open ? "overview-clamp" : ""}>{text || "No overview available."}</p>
      {long && (
        <button type="button" className="extra-btn" onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}

export function ShareButton({ title }) {
  const [note, setNote] = useState("");
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ title, url: window.location.href });
      await navigator.clipboard.writeText(window.location.href);
      setNote("Link copied");
    } catch (error) {
      if (error.name === "AbortError") return; // person closed the share sheet
      setNote("Couldn’t share");
    }
    setTimeout(() => setNote(""), 2000);
  };
  return (
    <button type="button" className="extra-btn" onClick={share} aria-live="polite">
      <Share2 size={16} /> {note || "Share"}
    </button>
  );
}

export function PhotosVideos({ videos = [], photos = [], onPlay }) {
  if (!videos.length && !photos.length) return null;
  return (
    <div className="media-gallery">
      <h2>Photos and videos</h2>
      <div className="gallery-row">
        {videos.map((v) => (
          <button
            key={v.key}
            type="button"
            className="gallery-item"
            onClick={() => onPlay(`https://www.youtube.com/watch?v=${v.key}`)}
          >
            <img loading="lazy" src={`https://i.ytimg.com/vi/${v.key}/mqdefault.jpg`} alt="" />
            <Play className="gallery-play" />
            <span>{v.name}</span>
          </button>
        ))}
        {photos.map((path) => (
          <a
            key={path}
            className="gallery-item"
            href={`https://image.tmdb.org/t/p/original${path}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <img loading="lazy" src={`https://image.tmdb.org/t/p/w500${path}`} alt="Still" />
          </a>
        ))}
      </div>
    </div>
  );
}

export function DetailsSkeleton() {
  return (
    <div className="details-skeleton" role="status" aria-label="Loading details">
      <div className="sk sk-poster" />
      <div className="sk-lines">
        <div className="sk sk-short" />
        <div className="sk sk-title" />
        <div className="sk sk-line" />
        <div className="sk sk-line" />
        <div className="sk sk-block" />
      </div>
    </div>
  );
}
