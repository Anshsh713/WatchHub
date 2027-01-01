import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Play, Share2 } from "lucide-react";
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
  const copied = note === "Link copied";
  return (
    <button
      type="button"
      className={`share-icon-btn${copied ? " is-copied" : ""}`}
      onClick={share}
      aria-label={note || "Share"}
      title={note || "Share"}
    >
      {copied ? <Check size={16} /> : <Share2 size={16} />}
    </button>
  );
}

export function PhotosVideos({ videos = [], photos = [], onPlay, onOpenPhoto }) {
  const rowRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = rowRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [videos, photos, updateScrollState]);

  const handleScroll = (direction) => {
    const el = rowRef.current;
    if (!el) return;
    const amount = direction === "left" ? -el.clientWidth * 0.75 : el.clientWidth * 0.75;
    el.scrollBy({ left: amount, behavior: "smooth" });
  };

  if (!videos.length && !photos.length) return null;

  return (
    <section className="section media-gallery">
      <div className="gallery-header">
        <h2>Photos & Videos</h2>
        <div className="gallery-controls">
          <button
            type="button"
            className={`gallery-arrow-btn${!canScrollLeft ? " disabled" : ""}`}
            onClick={() => handleScroll("left")}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className={`gallery-arrow-btn${!canScrollRight ? " disabled" : ""}`}
            onClick={() => handleScroll("right")}
            disabled={!canScrollRight}
            aria-label="Scroll right"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="gallery-row" ref={rowRef} onScroll={updateScrollState}>
        {videos.map((v) => (
          <button
            key={v.key}
            type="button"
            className="gallery-item"
            onClick={() => onPlay(`https://www.youtube.com/watch?v=${v.key}`)}
          >
            <img loading="lazy" src={`https://i.ytimg.com/vi/${v.key}/mqdefault.jpg`} alt={v.name} />
            <span className="gallery-play" aria-hidden="true">
              <Play size={18} fill="currentColor" />
            </span>
            <div className="gallery-info">
              <h4 title={v.name}>{v.name}</h4>
            </div>
          </button>
        ))}
        {photos.map((path) => (
          <button
            key={path}
            type="button"
            className="gallery-item"
            onClick={() => onOpenPhoto?.(path)}
            aria-label="Open photo"
          >
            <img loading="lazy" src={`https://image.tmdb.org/t/p/w500${path}`} alt="Still" />
          </button>
        ))}
      </div>
    </section>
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
