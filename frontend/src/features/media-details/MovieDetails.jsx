import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useMedia } from "../../context/MediaContext";
import { motion, AnimatePresence } from "framer-motion";
import "./movieDetails.css";
import VideoLoader from "../../components/common/VideoLoader";
import { Dot, X, Calendar, User, ArrowRight } from "lucide-react";
import { useLocationContext } from "../../context/LocationContext";
import VibeChart from "../../components/common/VibeChart";
import Awards, { AwardsSummary } from "./Awards";
import { useRef } from "react";
import ReviewFilter from "../reviews/Review";
import WatchListButton from "../watchlist/WatchListButton";
import WatchedButton from "../watchlist/WatchedButton";
import AddToCollectionButton from "../collections/AddToCollectionButton";
import API from "../../services/axiosApi";
import {
  getDaysUntilRelease,
  getReleaseStatus,
  getToday,
} from "../../utils/releaseDate";
import { useMediaReviews } from "../../context/MediaReviewsContext";
import { getRatingConfig } from "../../utils/ratingConfig";
import WatchHubRatingPill from "../../components/common/WatchHubRatingPill";
import InterestedButton from "./interested-button/InterestedButton";
import WatchOptions from "./WatchOptions";
import EpisodeDrawer from "./EpisodeDrawer";
import { formatDate } from "./formatDate";
import {
  DetailsSkeleton,
  Overview,
  PhotosVideos,
  ShareButton,
} from "./DetailExtras";

const DEFAULT_PROFILE =
  "https://static.vecteezy.com/system/resources/previews/024/983/914/non_2x/simple-user-default-icon-free-png.png";

const MotionButton = motion.button;

const getYouTubeEmbedUrl = (trailer) => {
  const videoId = trailer?.match(
    /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/i,
  )?.[1];

  return videoId
    ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=0&playsinline=1&rel=0&origin=${encodeURIComponent(window.location.origin)}`
    : null;
};

const getLanguageName = (langCode) => {
  if (!langCode) return "N/A";
  try {
    return (
      new Intl.DisplayNames(["en"], { type: "language" }).of(langCode) ||
      langCode.toUpperCase()
    );
  } catch {
    return String(langCode).toUpperCase();
  }
};

// One card per person, with all their roles joined.
const KEY_JOBS = [
  "Director",
  "Creator",
  "Writer",
  "Screenplay",
  "Story",
  "Producer",
];

const mergePeople = (people) => {
  const byPerson = new Map();
  people.forEach((person) => {
    const key = person.id || person.name;
    const entry = byPerson.get(key) || { ...person, roles: new Set() };
    const role = person.character || person.job;
    if (role) entry.roles.add(role);
    byPerson.set(key, entry);
  });
  const rank = ({ roles }) =>
    Math.min(
      KEY_JOBS.length,
      ...[...roles].map((r) => KEY_JOBS.indexOf(r)).filter((i) => i >= 0),
    );
  const list = [...byPerson.values()];
  // Cast keeps TMDB's billing order; crew shows the main jobs first.
  if (list.some((p) => p.job)) list.sort((a, b) => rank(a) - rank(b));
  return list.map((p) => ({ ...p, role: [...p.roles].join(", ") }));
};

const ScrollablePeople = ({ title, data }) => {
  const ref = useRef(null);
  const [count, setCount] = useState(10);
  const people = mergePeople(data);
  const loadMore = () => {
    const el = ref.current;
    if (el && el.scrollWidth - el.scrollLeft - el.clientWidth < 300) {
      setCount((n) => Math.min(n + 10, people.length));
    }
  };
  // Also fill wide screens where the first 10 do not overflow.
  useEffect(() => {
    if (count < people.length) loadMore();
  }, [count, people.length]);
  return (
    <div className="scroll-section">
      <h2>{title}</h2>

      <motion.div ref={ref} className="scroll-container" onScroll={loadMore}>
        {people.slice(0, count).map((person, idx) => (
          <div
            key={person.credit_id || `${person.id}-${idx}`}
            className="person-card"
          >
            <img
              loading="lazy"
              src={
                person.profile_path
                  ? `https://image.tmdb.org/t/p/w200${person.profile_path}`
                  : DEFAULT_PROFILE
              }
              alt={person.name}
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = DEFAULT_PROFILE;
              }}
            />
            <p>{person.name}</p>
            {person.role && (
              <span className="person-role" title={person.role}>
                {person.role}
              </span>
            )}
          </div>
        ))}
      </motion.div>
    </div>
  );
};

export default function MediaDetail() {
  const { id, type } = useParams();
  const [searchParams] = useSearchParams();
  const mediaFormat = searchParams.get("format");
  const navigate = useNavigate();
  const { userLocation } = useLocationContext();
  const { fetchMediaDetails, mediaDetails, loading, error, setCurrentType } =
    useMedia();
  const [video, setVideo] = useState(false);
  const [backdropError, setBackdropError] = useState(false);
  const [posterError, setPosterError] = useState(false);
  const [relatedNews, setRelatedNews] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const { stats } = useMediaReviews();
  const [selectedSeason, setSelectedSeason] = useState(null);
  const [episodeSeason, setEpisodeSeason] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);
  const [activePhoto, setActivePhoto] = useState(null);
  const [seasonRatings, setSeasonRatings] = useState({});
  const reviewsRef = useRef(null);
  const today = getToday();

  useEffect(() => {
    setSelectedSeason(null);
    setEpisodeSeason(null);
    setSeasonRatings({});
    setActiveVideo(null);
    setActivePhoto(null);
    setVideo(false);
  }, [id, type]);

  useEffect(() => {
    if (type === "movie") return undefined;

    const controller = new AbortController();
    API.get(`/reviews/seasons/${id}`, { signal: controller.signal })
      .then(({ data }) => setSeasonRatings(data || {}))
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") {
          console.error("Error fetching season ratings:", err);
        }
      });

    return () => controller.abort();
  }, [id, type, stats]);

  useEffect(() => {
    if (!mediaDetails?.name || String(mediaDetails.id) !== String(id)) {
      return undefined;
    }
    const controller = new AbortController();
    setRelatedNews([]);

    const fetchRelatedNews = async () => {
      const { Director = [], Producer = [], Actor = [] } =
        mediaDetails.keyPeople || {};
      // Title first, then director, producer and actors.
      const terms = [
        ...new Set([mediaDetails.name, ...Director, ...Producer, ...Actor]),
      ];
      const found = new Map();

      // One term at a time, stopping at 3, to save news API calls.
      for (const term of terms) {
        try {
          const { data } = await API.get("/news", {
            params: { search: term, contentType: "all", page: 1 },
            signal: controller.signal,
          });
          // Whole-phrase match, so a short title like "Up" skips "update".
          const phrase = new RegExp(
            `(^|[^\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`,
            "iu",
          );
          (data.articles || [])
            .filter((a) => phrase.test(`${a.title} ${a.description}`))
            .forEach((a) => {
              if (found.size < 3) found.set(a.url || a.id, a);
            });
          if (controller.signal.aborted) return;
          setRelatedNews([...found.values()]);
          if (found.size >= 3) return;
        } catch (err) {
          if (err.code === "ERR_CANCELED") return;
          console.error("Error fetching related news:", err);
        }
      }
    };

    fetchRelatedNews();
    return () => controller.abort();
  }, [id, mediaDetails?.id, mediaDetails?.name]);

  const isAnimeDetails =
    type === "anime" ||
    (Boolean(mediaDetails?.genres?.some((g) => g.id === 16)) &&
      mediaDetails?.language === "ja");
  const effectiveType = isAnimeDetails ? "anime" : type;

  useEffect(() => {
    if (isAnimeDetails) {
      setCurrentType("anime");
    }
  }, [isAnimeDetails, setCurrentType]);

  useEffect(() => {
    if (id && type) {
      setPosterError(false);
      setBackdropError(false);
      setRelatedNews([]);
      fetchMediaDetails(
        id,
        type,
        userLocation?.countryCode || "IN",
        mediaFormat,
      );
      setCurrentType(type);
    }
  }, [id, type, mediaFormat, userLocation?.countryCode]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    if (!selectedArticle) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedArticle(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedArticle]);

  useEffect(() => {
    if (video || activePhoto || selectedArticle) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }

    return () => {
      document.body.style.overflow = "auto";
    };
  }, [video, activePhoto, selectedArticle]);

  useEffect(() => {
    if (!video && !activePhoto) return undefined;
    const close = (event) => {
      if (event.key === "Escape") {
        setVideo(false);
        setActivePhoto(null);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [video, activePhoto]);

  function formatDuration(minutes) {
    if (!minutes) return null;

    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  }

  const isMismatch = !mediaDetails || String(mediaDetails.id) !== String(id);

  if (loading || (isMismatch && !error)) {
    return (
      <div className="Main-box">
        {mediaDetails ? (
          <DetailsSkeleton />
        ) : (
          <AnimatePresence>
            <VideoLoader />
          </AnimatePresence>
        )}
      </div>
    );
  }

  if (error && isMismatch) {
    return (
      <div
        className="Main-box"
        style={{
          minHeight: "70vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "16px",
          color: "#fff",
          textAlign: "center",
          padding: "24px",
        }}
      >
        <h2>Could not load this title</h2>
        <p style={{ color: "#aaa" }}>
          Please check your internet connection and try again.
        </p>
        <button
          className="btn-primary"
          onClick={() =>
            fetchMediaDetails(
              id,
              type,
              userLocation?.countryCode || "IN",
              mediaFormat,
            )
          }
        >
          Retry
        </button>
      </div>
    );
  }

  const releaseDate = mediaDetails.theatreStatus?.releaseDate;
  const isUpcoming = releaseDate
    ? releaseDate > today
    : ["Rumored", "Planned", "In Production", "Post Production"].includes(
        mediaDetails.status,
      );

  const media_details = [
    { title: "Directed By", content: mediaDetails?.director || "N/A" },
    {
      title: "Country",
      content: mediaDetails?.country?.map((c) => c.name).join(", ") || "N/A",
    },
    {
      title: "Language",
      content: getLanguageName(mediaDetails?.language),
    },
    { title: "Age Rating", content: mediaDetails.ageRating || "N/A" },
  ];

  const trailerEmbedUrl = getYouTubeEmbedUrl(
    activeVideo || mediaDetails.trailer,
  );

  return (
    <div className="Main-box">
      <div
        className="banner"
        onClick={() => {
          setActiveVideo(null);
          if (mediaDetails.trailer) setVideo(true);
        }}
        style={{ cursor: trailerEmbedUrl ? "pointer" : "default" }}
      >
        {!backdropError && mediaDetails.images?.backdrop ? (
          <img
            loading="lazy"
            src={`https://image.tmdb.org/t/p/original${mediaDetails.images.backdrop}`}
            alt="Backdrop"
            onError={() => setBackdropError(true)}
          />
        ) : (
          <div className="banner-placeholder"></div>
        )}
        <div className="banner-overlay-movie"></div>
      </div>
      <div className="main-content">
        <div className="media-image">
          <div className="image">
            {!posterError && mediaDetails.images?.poster ? (
              <img
                loading="lazy"
                src={`https://image.tmdb.org/t/p/original${mediaDetails.images.poster}`}
                alt={mediaDetails.name}
                onError={() => setPosterError(true)}
              />
            ) : (
              <div className="poster-placeholder">
                <span className="placeholder-icon">🎬</span>
                <span className="placeholder-text">{mediaDetails.name}</span>
                <span className="placeholder-subtext">Poster unavailable</span>
              </div>
            )}
          </div>
        </div>
        <div className="media-details">
          <div className="idea">
            {mediaDetails.type === "movie"
              ? "Movie"
              : mediaDetails.type === "tv"
                ? "Show"
                : mediaDetails.type === "anime"
                  ? "Anime"
                  : ""}
            {mediaDetails.theatreStatus?.releaseDate && (
              <>
                <Dot size={30} />
                {formatDate(mediaDetails.theatreStatus.releaseDate)}
              </>
            )}
            {(mediaDetails.duration || mediaDetails.episodeRuntime) && (
              <>
                <Dot size={30} />
                {formatDuration(
                  mediaDetails.duration
                    ? mediaDetails.duration
                    : mediaDetails.episodeRuntime,
                )}
              </>
            )}
            {mediaDetails.totalSeasons ? (
              <>
                <Dot size={30} /> {mediaDetails.totalSeasons} Seasons
              </>
            ) : null}
            {mediaDetails.totalEpisodes ? (
              <>
                <Dot size={30} /> {mediaDetails.totalEpisodes} Episodes
              </>
            ) : null}
            {mediaDetails.nextEpisodeDate >= today && (
              <>
                <Dot size={30} /> Next episode:{" "}
                {formatDate(mediaDetails.nextEpisodeDate)}
              </>
            )}
          </div>
          <div className="Name">
            <h1>{mediaDetails.name}</h1>
            <div className="media-actions-row">
              {isUpcoming && (
                <InterestedButton
                  mediaId={id}
                  tmdbType={
                    effectiveType === "anime"
                      ? mediaFormat === "movie"
                        ? "movie"
                        : "tv"
                      : mediaDetails.totalSeasons == null
                        ? "movie"
                        : "tv"
                  }
                  mediaType={effectiveType}
                  title={mediaDetails.name}
                  posterPath={mediaDetails.images?.poster}
                  releaseDate={releaseDate}
                />
              )}
              <WatchListButton
                mediaId={id}
                mediaType={effectiveType}
                title={mediaDetails.name}
                posterPath={mediaDetails.images?.poster}
                backdropPath={mediaDetails.images?.backdrop}
                releaseDate={mediaDetails.theatreStatus?.releaseDate}
                tmdbType={
                  effectiveType === "anime"
                    ? mediaFormat === "movie"
                      ? "movie"
                      : "tv"
                    : mediaDetails.type
                }
                size="icon"
              />
              <AddToCollectionButton
                mediaItem={{
                  tmdbId: id,
                  mediaType: effectiveType,
                  title: mediaDetails.name,
                  posterPath: mediaDetails.images?.poster,
                  backdropPath: mediaDetails.images?.backdrop,
                  releaseDate: mediaDetails.theatreStatus?.releaseDate,
                  voteAverage:
                    mediaDetails.tmdb_rating ?? mediaDetails.vote_average ?? 0,
                  genres:
                    mediaDetails.genres?.map((g) => g.name || g) ||
                    mediaDetails.vibeChart?.map((v) => v.name) ||
                    [],
                }}
                variant="icon"
              />
              {mediaDetails.theatreStatus?.releaseDate <= today ? (
                <WatchedButton
                  mediaId={id}
                  mediaType={effectiveType}
                  title={mediaDetails.name}
                  posterPath={mediaDetails.images?.poster}
                  backdropPath={mediaDetails.images?.backdrop}
                  releaseDate={mediaDetails.theatreStatus?.releaseDate}
                  tmdbType={
                    effectiveType === "anime"
                      ? mediaFormat === "movie"
                        ? "movie"
                        : "tv"
                      : mediaDetails.type
                  }
                />
              ) : null}
              <ShareButton title={mediaDetails.name} />
            </div>
          </div>
          <div className="media-idea">
            <div className="media-title">
              {media_details.map((data) => (
                <div key={data.title} className="title">
                  <h5>{data.title}</h5>
                  <p>{data.content}</p>
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="awards-jump"
            onClick={() =>
              document
                .getElementById("awards")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            <AwardsSummary
              tmdbId={id}
              tmdbType={
                effectiveType === "anime"
                  ? mediaFormat === "movie"
                    ? "movie"
                    : "tv"
                  : type
              }
            />
          </button>
        </div>
      </div>
      <div className="content">
        <div className="overview-cast-crew">
          <div className="Overview">
            <h1>Overview</h1>
            <Overview key={id} text={mediaDetails.overview} />
          </div>
          <div className="cast-crew">
            {mediaDetails.cast?.length > 0 && (
              <ScrollablePeople
                key={`cast-${id}`}
                title="Cast"
                data={mediaDetails.cast}
              />
            )}

            {mediaDetails.crew?.length > 0 && (
              <ScrollablePeople
                key={`crew-${id}`}
                title="Crew"
                data={mediaDetails.crew}
              />
            )}
          </div>
        </div>
        <div className="vide-watch">
          <div className="vide">
            <VibeChart data={mediaDetails.vibeChart} />
          </div>
          <div className="watch">
            <WatchOptions
              title={mediaDetails.name}
              platforms={mediaDetails.platforms}
              theatre={mediaDetails.theatreStatus}
              region={userLocation?.countryCode || "IN"}
              country={userLocation?.country || "India"}
            />
          </div>
        </div>
        {/**<pre>{JSON.stringify(mediaDetails, null, 2)}</pre>**/}
      </div>

      <div className="details-bottom">
        <PhotosVideos
          videos={mediaDetails.videos}
          photos={mediaDetails.photos}
          onPlay={(url) => {
            setActivePhoto(null);
            setActiveVideo(url);
            setVideo(true);
          }}
          onOpenPhoto={(path) => {
            setVideo(false);
            setActivePhoto(path);
          }}
        />
        {mediaDetails.productionHouses?.length > 0 && (
          <div className="section">
            <h2>Production</h2>
            <div className="production-list">
              {mediaDetails.productionHouses.map((house) => (
                <div key={house.id} className="production-card">
                  {house.name}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="details-last">
          <Awards
            tmdbId={id}
            tmdbType={
              effectiveType === "anime"
                ? mediaFormat === "movie"
                  ? "movie"
                  : "tv"
                : type
            }
          />
        </div>
      </div>

      {[mediaDetails.relatedcontent, mediaDetails.peopleRelated]
        .filter((section) => section?.results?.length > 0)
        .map((section) => (
        <section className="related-content-section" key={section.kind}>
          <h2 className="related-content-heading">
            {section.kind === "collection"
              ? section.title
              : section.kind === "seasons"
                ? "Seasons"
                : section.title ||
                  (effectiveType === "anime"
                    ? "Similar Anime"
                    : section.kind === "similar" &&
                        mediaDetails.type === "tv"
                      ? "Similar Shows"
                      : "Similar Movies")}
          </h2>
          <div className="related-content-grid">
            {section.results.map((item, index) => {
              const isSeason = section.kind === "seasons";
              const title = isSeason ? item.name : item.title || item.name;
              const image = item.poster_path;
              const year = (
                item.air_date ||
                item.release_date ||
                item.first_air_date ||
                ""
              ).slice(0, 4);
              const seasonRating = isSeason
                ? seasonRatings[item.season_number]
                : null;
              const ratingCfg = seasonRating
                ? getRatingConfig(seasonRating.rating)
                : null;
              const releaseDate =
                item.next_episode_date ||
                item.air_date ||
                item.release_date ||
                item.first_air_date ||
                "";
              const daysRemaining = getDaysUntilRelease(releaseDate);
              const isUpcoming = daysRemaining !== null && daysRemaining >= 0;
              const itemType = item.media_type || mediaDetails.type;
              const cardType = isSeason
                ? "Season"
                : itemType === "anime"
                  ? "Anime"
                  : itemType === "tv"
                    ? "Series"
                    : "Movie";
              const itemKey = isSeason
                ? item.id || item.season_number || index
                : `${itemType}-${item.id}`;
              const handleOpen = () => {
                if (isSeason) {
                  if (!item.air_date || item.air_date > today) return;
                  setSelectedSeason(item.season_number);
                  reviewsRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                  return;
                }
                const query =
                  itemType === "anime" && item.format
                    ? `?format=${item.format}`
                    : "";
                navigate(`/media/${itemType}/${item.id}${query}`);
              };
              return (
                <div
                  className={`related-content-card${isSeason ? " season-card" : ""}`}
                  key={itemKey}
                  onClick={handleOpen}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleOpen();
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    isSeason ? undefined : `Open ${title || "related title"}`
                  }
                >
                  {image ? (
                    <img
                      className="related-content-image"
                      src={`https://image.tmdb.org/t/p/w500${image}`}
                      alt={title || "Related title"}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.style.display = "none";
                        event.currentTarget.parentElement?.classList.add(
                          "related-content-placeholder",
                        );
                      }}
                    />
                  ) : (
                    <div className="related-content-placeholder">No Image</div>
                  )}
                  {seasonRating && ratingCfg && (
                    <WatchHubRatingPill
                      item={{
                        watchhub_rating: {
                          total: seasonRating.total,
                          dominantRatingId: getRatingConfig(seasonRating.rating)
                            ?.id,
                          dominantPercent: seasonRating.percent,
                        },
                      }}
                    />
                  )}
                  {isUpcoming && (
                    <span className="upcoming-release-badge">
                      {getReleaseStatus(releaseDate)}
                    </span>
                  )}
                  <div className="related-content-info">
                    <h3>{title}</h3>
                    <div className="related-content-meta">
                      {isSeason
                        ? year && <span>{year}</span>
                        : year && <span>{year}</span>}
                      {isSeason ? (
                        <button
                          type="button"
                          className="season-episodes-btn"
                          onClick={(event) => {
                            event.stopPropagation();
                            setEpisodeSeason(item.season_number);
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                        >
                          {item.episode_count || 0} Episodes ›
                        </button>
                      ) : (
                        <span className="related-content-type">{cardType}</span>
                      )}
                      {isUpcoming && releaseDate && (
                        <span className="upcoming-exact-date">
                          {new Date(
                            `${releaseDate}T00:00:00`,
                          ).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                    {item.reason && (
                      <div className="related-content-meta">{item.reason}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        ))}

      {episodeSeason !== null && (
        <EpisodeDrawer
          key={`${id}-${episodeSeason}`}
          showId={id}
          season={episodeSeason}
          title={`${mediaDetails.name} · Season ${episodeSeason}`}
          onClose={() => setEpisodeSeason(null)}
        />
      )}

      {/* Related News Section */}
      {relatedNews && relatedNews.length > 0 && (
        <div className="related-news-section">
          <div className="related-news-header">
            <h2>Related News</h2>
            <p>
              Catch the latest stories, developments, and reviews about{" "}
              {mediaDetails.name} and the people behind it
            </p>
          </div>
          <div className="related-news-grid">
            {relatedNews.slice(0, 3).map((article) => (
              <div
                className="related-news-card"
                key={article.url || article.id}
                onClick={() => setSelectedArticle(article)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedArticle(article);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={`Read story preview: ${article.title}`}
              >
                <div className="related-news-img-wrapper">
                  <img
                    src={article.image}
                    alt={article.title}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src =
                        "https://images.unsplash.com/photo-1504711434969-e33886168f5c?q=80&w=600&auto=format&fit=crop";
                    }}
                  />
                  <span className="related-news-source">{article.source}</span>
                </div>
                <div className="related-news-info">
                  <h3>{article.title}</h3>
                  <p>{article.description}</p>
                  <div className="related-news-card-footer">
                    <span>
                      {new Date(article.publishedAt).toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric", year: "numeric" },
                      )}
                    </span>
                    <span className="read-more-accent">Read Article →</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modern Article Details Modal */}
      {selectedArticle && (
        <div
          className="article-modal-overlay"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="article-modal-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="related-article-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close-btn mobile-tab-only"
              onClick={() => setSelectedArticle(null)}
              aria-label="Close article preview"
            >
              <X size={20} />
            </button>
            <div className="modal-image-container">
              <img
                src={selectedArticle.image}
                alt={selectedArticle.title}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src =
                    "https://images.unsplash.com/photo-1504711434969-e33886168f5c?q=80&w=600&auto=format&fit=crop";
                }}
              />
              <div className="modal-image-overlay"></div>
              <span className="modal-badge badge-details-page">
                RELATED NEWS
              </span>
            </div>

            <div className="modal-body">
              <div className="modal-meta">
                <span className="modal-source">{selectedArticle.source}</span>
                <span className="modal-divider">•</span>
                <div className="modal-meta-item">
                  <Calendar size={14} />
                  <span>
                    {new Date(selectedArticle.publishedAt).toLocaleDateString(
                      undefined,
                      { month: "short", day: "numeric", year: "numeric" },
                    )}
                  </span>
                </div>
                <span className="modal-divider">•</span>
                <div className="modal-meta-item">
                  <User size={14} />
                  <span>{selectedArticle.author}</span>
                </div>
                {selectedArticle.impact && (
                  <>
                    <span className="modal-divider">•</span>
                    <div className="modal-meta-item">
                      <span>{selectedArticle.impact}</span>
                    </div>
                  </>
                )}
              </div>

              <h2 id="related-article-title" className="modal-title">
                {selectedArticle.title}
              </h2>

              {selectedArticle.description && (
                <p className="modal-description">
                  {selectedArticle.description}
                </p>
              )}

              <div className="modal-divider-line"></div>

              <button
                type="button"
                className="modal-read-full-btn bg-details-page"
                onClick={() => {
                  navigate(`/news/${encodeURIComponent(selectedArticle.url)}`, {
                    state: {
                      article: selectedArticle,
                      allNews: relatedNews,
                    },
                  });
                  setSelectedArticle(null);
                  window.scrollTo(0, 0);
                }}
              >
                Read Full Coverage
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {mediaDetails.theatreStatus?.releaseDate &&
      mediaDetails.theatreStatus.releaseDate <= today ? (
        <div className="Reviews-media" ref={reviewsRef}>
          {selectedSeason !== null && (
            <div className="season-review-header">
              <h2>Season {selectedSeason} Reviews</h2>
              <button
                type="button"
                className="season-back-button"
                onClick={() => setSelectedSeason(null)}
              >
                Back to Whole Series
              </button>
            </div>
          )}
          <ReviewFilter
            key={`${mediaDetails.id}-${selectedSeason ?? "all"}`}
            mediaID={
              selectedSeason !== null
                ? `${mediaDetails.id}-s${selectedSeason}`
                : mediaDetails.id
            }
            watchlistID={mediaDetails.id}
            mediaType={mediaDetails.type}
          />
        </div>
      ) : null}
      <AnimatePresence>
        {activePhoto && (
          <motion.div
            className="trailer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setActivePhoto(null)}
          >
            <button
              type="button"
              className="trailer-close"
              aria-label="Close photo"
              onClick={() => setActivePhoto(null)}
            >
              ✕
            </button>
            <div
              className="photo-modal-content"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={`https://image.tmdb.org/t/p/original${activePhoto}`}
                alt={mediaDetails.name || "Photo"}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {video && trailerEmbedUrl && (
          <motion.div
            className="trailer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setVideo(false)}
          >
            <button
              type="button"
              className="trailer-close"
              aria-label="Close video"
              onClick={() => setVideo(false)}
            >
              ✕
            </button>
            <div
              className="trailer-content"
              onClick={(e) => e.stopPropagation()}
            >
              <iframe
                key={trailerEmbedUrl}
                src={trailerEmbedUrl}
                title="Trailer"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
              <a
                className="trailer-fallback"
                href={activeVideo || mediaDetails.trailer}
                target="_blank"
                rel="noopener noreferrer"
              >
                Not playing? Watch on YouTube
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
