import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMedia } from "../../Context/MediaContext";
import { motion, AnimatePresence } from "framer-motion";
import "./MovieDetails.css";
import VideoLoader from "../Common/VideoLoader";
import {
  Dot,
  ChevronRight,
  X,
  Calendar,
  User,
  ArrowRight,
  Ticket,
  MapPin,
} from "lucide-react";
import { useLocationContext } from "../../Context/LocationContext";
import "../TheatreBooking/TheatreBooking.css";
import VibeChart from "../Common/VideChart";
import { useRef } from "react";
import ReviewFilter from "../MediaReviews/Review";
import WatchListButton from "../WatchList/WatchListButton";
import WatchedButton from "../WatchList/WatchedButton";
import AddToCollectionButton from "../Collections/AddToCollectionButton";
import API from "../../Services/Axios_api";

const DEFAULT_PROFILE =
  "https://static.vecteezy.com/system/resources/previews/024/983/914/non_2x/simple-user-default-icon-free-png.png";

const MotionButton = motion.button;

const getYouTubeEmbedUrl = (trailer) => {
  const videoId = trailer?.match(
    /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]+)/i,
  )?.[1];

  return videoId
    ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1`
    : null;
};

const formatReleaseDate = (releaseDate) => {
  if (!releaseDate) return "";

  const date = new Date(releaseDate);
  if (Number.isNaN(date.getTime())) return releaseDate.slice(0, 12);

  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

  return date < twoMonthsAgo
    ? releaseDate.slice(0, 4)
    : releaseDate.slice(0, 12);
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

const getDirectPlatformLink = (providerName, movieTitle, fallbackLink) => {
  if (!movieTitle) return fallbackLink;
  const q = encodeURIComponent(movieTitle);
  const name = providerName?.toLowerCase() || "";

  if (name.includes("netflix")) {
    return `https://www.netflix.com/search?q=${q}`;
  }
  if (name.includes("amazon") || name.includes("prime video")) {
    return `https://www.primevideo.com/search/ref=atv_sr_sug_l?phrase=${q}`;
  }
  if (name.includes("hotstar") || name.includes("disney")) {
    return `https://www.hotstar.com/in/explore?q=${q}`;
  }
  if (name.includes("jio")) {
    return `https://www.jiocinema.com/search/${q}`;
  }
  if (name.includes("apple")) {
    return `https://tv.apple.com/search?term=${q}`;
  }
  if (name.includes("zee5")) {
    return `https://www.zee5.com/search?q=${q}`;
  }
  if (name.includes("sonyliv") || name.includes("sony liv")) {
    return `https://www.sonyliv.com/search?query=${q}`;
  }
  if (name.includes("crunchyroll")) {
    return `https://www.crunchyroll.com/search?q=${q}`;
  }
  if (name.includes("youtube")) {
    return `https://www.youtube.com/results?search_query=${q}+movie`;
  }

  return (
    fallbackLink ||
    `https://www.google.com/search?q=${encodeURIComponent(`${providerName} watch ${movieTitle}`)}`
  );
};

const ScrollablePeople = ({ title, data }) => {
  const ref = useRef(null);
  return (
    <div className="scroll-section">
      <h2>{title}</h2>

      <motion.div ref={ref} className="scroll-container">
        {data.map((person, idx) => (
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
          </div>
        ))}
      </motion.div>
    </div>
  );
};

export default function MediaDetail() {
  const { id, type } = useParams();
  const navigate = useNavigate();
  const { userLocation, setIsLocationModalOpen } = useLocationContext();
  const { fetchMediaDetails, mediaDetails, loading, error, setCurrentType } =
    useMedia();
  const [video, setVideo] = useState(false);
  const [backdropError, setBackdropError] = useState(false);
  const [posterError, setPosterError] = useState(false);
  const [relatedNews, setRelatedNews] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const today = new Date().toISOString().split("T")[0];

  useEffect(() => {
    if (mediaDetails && mediaDetails.name) {
      const fetchRelatedNews = async () => {
        try {
          const mappedType =
            mediaDetails.type === "tv" ? "show" : mediaDetails.type;
          const { data } = await API.get("/news", {
            params: {
              search: mediaDetails.name,
              contentType: mappedType,
              page: 1,
            },
          });
          setRelatedNews(data.articles || []);
        } catch (err) {
          console.error("Error fetching related news:", err);
        }
      };
      fetchRelatedNews();
    }
  }, [mediaDetails]);

  useEffect(() => {
    if (id && type) {
      setPosterError(false);
      setBackdropError(false);
      setRelatedNews([]);
      fetchMediaDetails(id, type, userLocation?.countryCode || "IN");
      setCurrentType(type);
    }
  }, [id, type, userLocation?.countryCode]);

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
    if (video || selectedArticle) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }

    return () => {
      document.body.style.overflow = "auto";
    };
  }, [video, selectedArticle]);

  function formatDuration(minutes) {
    if (!minutes) return null;

    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  }

  if (loading || !mediaDetails) {
    return (
      <div className="Main-box">
        <AnimatePresence>
          <VideoLoader />
        </AnimatePresence>
      </div>
    );
  }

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

  const isMovieTheatrical =
    (type === "movie" || mediaDetails?.type === "movie") &&
    mediaDetails?.theatreStatus?.isInTheatre === true;

  const getTicketingPlatform = () => {
    const code = userLocation?.countryCode || "IN";
    const locName = userLocation?.city || userLocation?.state || "";
    if (code === "US") {
      return {
        name: "Fandango / AMC",
        logo: "https://www.fandango.com/favicon.ico",
        link: `https://www.google.com/search?q=${encodeURIComponent(`Fandango tickets ${mediaDetails.name} ${locName}`)}`,
      };
    }
    if (code === "GB") {
      return {
        name: "Odeon / Cineworld",
        logo: "https://www.odeon.co.uk/favicon.ico",
        link: `https://www.google.com/search?q=${encodeURIComponent(`Cinema tickets ${mediaDetails.name} ${locName}`)}`,
      };
    }
    return {
      name: "BookMyShow",
      logo: "https://play-lh.googleusercontent.com/TB_8RMvDjxGmx06LBK-8opRFJ0msb6hSZalEtOMBmxgJ4jYE_i0BmdRuMWChCE76tLnxoytZ75Cew_r0_JDd",
      link: `https://www.google.com/search?q=${encodeURIComponent(
        `BookMyShow ${mediaDetails.name} movie tickets ${locName}`,
      )}`,
    };
  };

  const bookingPlatforms = [
    getTicketingPlatform(),
    {
      name: "WatchHub Booking",
      logo: "/Watchhub.png",
      link: `/booking/movie/${id}`,
    },
  ];

  const normalizePlatforms = (platforms) => {
    if (!platforms) return [];

    const allProviders = [
      ...(platforms.flatrate || []),
      ...(platforms.free || []),
      ...(platforms.ads || []),
    ];
    const unique = [];

    const seen = new Set();

    for (const provider of allProviders) {
      if (!seen.has(provider.provider_id)) {
        seen.add(provider.provider_id);
        unique.push({
          name: provider.provider_name,
          logo: `https://image.tmdb.org/t/p/w200${provider.logo_path}`,
          link: getDirectPlatformLink(
            provider.provider_name,
            mediaDetails?.name,
            platforms.link,
          ),
        });
      }
    }

    return unique;
  };

  const streamingPlatforms = normalizePlatforms(mediaDetails.platforms);
  const trailerEmbedUrl = getYouTubeEmbedUrl(mediaDetails.trailer);

  return (
    <div className="Main-box">
      <div
        className="banner"
        onClick={() => trailerEmbedUrl && setVideo(!video)}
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
                {formatReleaseDate(mediaDetails.theatreStatus.releaseDate)}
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
          </div>
          <div className="Name">
            <h1>{mediaDetails.name}</h1>
            <div className="media-actions-row">
              <WatchListButton
                mediaId={id}
                mediaType={type}
                title={mediaDetails.name}
                posterPath={mediaDetails.images?.poster}
                backdropPath={mediaDetails.images?.backdrop}
                releaseDate={mediaDetails.theatreStatus?.releaseDate}
                size="icon"
              />
              <AddToCollectionButton
                mediaItem={{
                  tmdbId: id,
                  mediaType: type,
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
              {isMovieTheatrical ? (
                <MotionButton
                  className="btn-book-tickets-direct icon-only"
                  aria-label="Buy tickets"
                  title={`Buy tickets in ${userLocation.city || userLocation.state}`}
                  onClick={() => navigate(`/booking/movie/${id}`)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 17 }}
                >
                  <Ticket size={18} />
                </MotionButton>
              ) : null}
              {mediaDetails.theatreStatus?.releaseDate <= today ? (
                <WatchedButton
                  mediaId={id}
                  mediaType={type}
                  title={mediaDetails.name}
                  posterPath={mediaDetails.images?.poster}
                  backdropPath={mediaDetails.images?.backdrop}
                  releaseDate={mediaDetails.theatreStatus?.releaseDate}
                />
              ) : null}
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
        </div>
      </div>
      <div className="content">
        <div className="overview-cast-crew">
          <div className="Overview">
            <h1>Overview</h1>
            <p>{mediaDetails.overview}</p>
          </div>
          <div className="cast-crew">
            {mediaDetails.cast?.length > 0 && (
              <ScrollablePeople title="Cast" data={mediaDetails.cast} />
            )}

            {mediaDetails.crew?.length > 0 && (
              <ScrollablePeople title="Crew" data={mediaDetails.crew} />
            )}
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
          </div>
        </div>
        <div className="vide-watch">
          <div className="vide">
            <VibeChart data={mediaDetails.vibeChart} />
          </div>
          <div className="watch">
            {isMovieTheatrical ? (
              <div className="theatre">
                <div className="theatre-tickets-title-bar">
                  <h3>Tickets On</h3>
                  <button
                    type="button"
                    className="theatre-loc-badge-btn"
                    onClick={() => setIsLocationModalOpen(true)}
                    title="Change location"
                  >
                    <MapPin size={11} />
                    <span>{userLocation.city || userLocation.state || userLocation.country}</span>
                  </button>
                </div>
                {bookingPlatforms.map((platform) =>
                  platform.name === "WatchHub Booking" ? (
                    <button
                      type="button"
                      key={platform.name}
                      className="whaton"
                      onClick={() =>
                        navigate(`/booking/movie/${id}`)
                      }
                    >
                      <div className="logo-show">
                        <img
                          src={platform.logo}
                          alt={platform.name}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = "/Watchhub.png";
                          }}
                        />
                      </div>
                      <span>{platform.name}</span>
                      <ChevronRight />
                    </button>
                  ) : (
                    <a
                      key={platform.name}
                      className="whaton"
                      href={platform.link}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <div className="logo-show">
                        <img
                          src={platform.logo}
                          alt={platform.name}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src =
                              "https://via.placeholder.com/40?text=▶";
                          }}
                        />
                      </div>

                      <span>{platform.name}</span>

                      <ChevronRight />
                    </a>
                  ),
                )}
              </div>
            ) : mediaDetails.platforms != null ? (
              <div className="theatre">
                <h3>Watch On</h3>
                {streamingPlatforms.map((platform) => (
                  <a
                    key={platform.name}
                    href={platform.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whaton"
                  >
                    <div className="logo-show">
                      <img
                        src={platform.logo}
                        alt={platform.name}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src =
                            "https://via.placeholder.com/40?text=▶";
                        }}
                      />
                    </div>

                    <span>{platform.name}</span>

                    <ChevronRight />
                  </a>
                ))}
              </div>
            ) : (
              <div className="theatre">
                <p>Currently not available on any platform.</p>
              </div>
            )}
          </div>
        </div>
        {/**<pre>{JSON.stringify(mediaDetails, null, 2)}</pre>**/}
      </div>

      {/* Related News Section */}
      {relatedNews && relatedNews.length > 0 && (
        <div className="related-news-section">
          <div className="related-news-header">
            <h2>Related News</h2>
            <p>
              Catch the latest stories, developments, and reviews about{" "}
              {mediaDetails.name}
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
        <div className="Reviews-media">
          <ReviewFilter
            mediaID={mediaDetails.id}
            mediaType={mediaDetails.type}
          />
        </div>
      ) : null}
      <AnimatePresence>
        {video && trailerEmbedUrl && (
          <motion.div
            className="trailer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={() => setVideo(false)}
          >
            <motion.div
              className="trailer-content"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{
                type: "spring",
                stiffness: 200,
                damping: 20,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <iframe
                width="100%"
                height="600"
                src={trailerEmbedUrl}
                title="Trailer"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
