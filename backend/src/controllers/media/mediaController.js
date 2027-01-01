const { todayIn, addDays } = require("../../utils/today");
const {
  buildVibeChart,
  genreParams,
  TV_SPLIT,
} = require("../../utils/genreInsights");
const { fetchFromTMDB } = require("../../services/tmdbService");
const { getRelatedByPeople } = require("../../services/relatedByPeople");
const {
  addWatchHubRatings,
  getWatchHubRatingMap,
} = require("../../utils/watchHubRating");

const memCache = {};

const releaseCache = {};

const cachedTMDB = (endpoint) => {
  const hit = releaseCache[endpoint];
  if (hit && hit.expiry > Date.now()) return hit.promise;

  const promise = fetchFromTMDB(endpoint).catch((err) => {
    delete releaseCache[endpoint];
    throw err;
  });
  releaseCache[endpoint] = { promise, expiry: Date.now() + 60 * 60 * 1000 };
  return promise;
};

const pickRegionDate = (releaseDates, region, fallback) => {
  const list =
    releaseDates?.results?.find((r) => r.iso_3166_1 === region)
      ?.release_dates || [];

  for (const types of [[3, 2], [4], [1]]) {
    const dates = list
      .filter((d) => types.includes(d.type) && d.release_date)
      .map((d) => d.release_date.slice(0, 10))
      .sort();
    if (dates.length) return dates[0];
  }
  return fallback || null;
};

const addReleaseInfo = (items, region) => {
  const today = todayIn(region);

  return Promise.all(
    (items || []).map(async (item) => {
      const isMovie = item.media_type !== "tv" && Boolean(item.title);
      try {
        if (isMovie) {
          const data = await cachedTMDB(`/movie/${item.id}/release_dates`);
          return {
            ...item,
            release_date: pickRegionDate(data, region, item.release_date),
          };
        }
        const details = await cachedTMDB(`/tv/${item.id}`);
        const next = details.next_episode_to_air?.air_date;
        return {
          ...item,
          release_date: item.first_air_date || null,
          next_episode_date: next && next >= today ? next : null,
        };
      } catch {
        return item;
      }
    }),
  );
};

// Also used by the interest controller.
exports.addReleaseInfo = addReleaseInfo;

const isEmbeddable = async (key) => {
  try {
    const r = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${key}&format=json`,
      { signal: AbortSignal.timeout(3000) },
    );
    return r.ok;
  } catch {
    return true;
  }
};

const pickTrailer = async (videos = [], originalLang = "en") => {
  const langRank = (video) =>
    video.iso_639_1 === originalLang ? 0 : video.iso_639_1 === "en" ? 1 : 2;

  const candidates = videos
    .filter(
      (video) =>
        video.site === "YouTube" &&
        (video.type === "Trailer" || video.type === "Teaser"),
    )
    .sort(
      (a, b) =>
        langRank(a) - langRank(b) ||
        Number(b.type === "Trailer") - Number(a.type === "Trailer") ||
        Number(b.official) - Number(a.official) ||
        new Date(b.published_at) - new Date(a.published_at),
    )
    .slice(0, 6);

  for (const video of candidates) {
    if (await isEmbeddable(video.key)) return video;
  }
  return null;
};

exports.invalidateHomeRatingCaches = () => {
  Object.keys(memCache).forEach((cacheKey) => {
    if (cacheKey.startsWith("home_sections_")) {
      delete memCache[cacheKey];
    }
  });
};

exports.getMedia = async (req, res) => {
  try {
    const { type, page = 1 } = req.query;

    let endpoint = "";
    let params = { page };

    if (type === "movie") {
      endpoint = "/discover/movie";
    } else if (type === "tv") {
      endpoint = "/discover/tv";
    } else if (type === "anime") {
      endpoint = "/discover/tv";
      params.with_genres = 16;
      params.with_original_language = "ja";
    } else if (type === "all") {
      endpoint = "/trending/all/week";
    } else {
      return res.status(400).json({ message: "Invalid media type" });
    }

    const data = await fetchFromTMDB(endpoint, params);

    res.json(data);
  } catch (error) {
    console.error("TMDB ERROR:", error.response?.data || error.message);
    res.status(500).json({ message: "Failed to fetch media" });
  }
};

const MOVIE_TO_TV = {
  28: 10759,
  12: 10759,
  878: 10765,
  14: 10765,
  10752: 10768,
};
const TV_TO_MOVIE = {
  10759: [28, 12],
  10765: [878, 14],
  10768: [10752],
  10762: [10751],
};
const TV_GENRES = [18, 35, 80, 99, 9648, 10751, 37, 10759, 10765, 10768, 10762];

const isAnimeItem = (item) =>
  item.original_language === "ja" && (item.genre_ids || []).includes(16);

const getMoreLikeThis = async ({ details, mediaType, isAnime, similar }) => {
  const genreIds = (details.genres || [])
    .map((g) => g.id)
    .filter((id) => id !== 16);
  const movieGenres = [
    ...new Set(
      genreIds.flatMap((id) => TV_TO_MOVIE[id] || (id < 10759 ? [id] : [])),
    ),
  ].slice(0, 2);
  const tvGenres = [
    ...new Set(
      genreIds
        .map((id) => MOVIE_TO_TV[id] || id)
        .filter((id) => TV_GENRES.includes(id)),
    ),
  ].slice(0, 2);
  const safeFetch = async (endpoint, params) => {
    try {
      const data = await fetchFromTMDB(endpoint, params);
      return data.results || [];
    } catch {
      return [];
    }
  };
  const discover = (type, genres, extra = {}) =>
    safeFetch(`/discover/${type}`, {
      with_genres: genres,
      sort_by: "popularity.desc",
      "vote_count.gte": 50,
      include_adult: false,
      ...extra,
    });

  const language = isAnime ? "en" : details.original_language || "en";

  const [recommended, movies, shows, anime] = await Promise.all([
    safeFetch(`/${mediaType}/${details.id}/recommendations`),
    movieGenres.length
      ? discover("movie", movieGenres.join("|"), {
          with_original_language: language,
          without_genres: 16,
        })
      : [],
    tvGenres.length
      ? discover("tv", tvGenres.join("|"), {
          with_original_language: language,
          without_genres: 16,
        })
      : [],
    discover("tv", tvGenres.length ? `16,${tvGenres[0]}` : "16", {
      with_original_language: "ja",
    }),
  ]);

  const toCard = (item, fallbackType) => {
    const format = item.media_type || fallbackType;
    return isAnimeItem(item)
      ? { ...item, media_type: "anime", format }
      : { ...item, media_type: format };
  };

  const own = (recommended.length ? recommended : similar).map((i) =>
    toCard(i, mediaType),
  );

  const pools = {
    movie: movies.map((i) => toCard(i, "movie")),
    tv: shows.map((i) => toCard(i, "tv")),
    anime: anime.map((i) => toCard(i, "tv")),
  };

  const ownKind = isAnime ? "anime" : mediaType;
  pools[ownKind] = [
    ...own.filter((i) => i.media_type === ownKind),
    ...pools[ownKind],
  ];

  const seen = new Set([`${mediaType}-${details.id}`]);
  const picked = [];

  const take = (list, count) => {
    for (const item of list) {
      if (count <= 0 || picked.length >= 5) break;
      const key = `${item.format || item.media_type}-${item.id}`;
      if (seen.has(key) || !item.poster_path) continue;
      seen.add(key);
      picked.push(item);
      count--;
    }
  };

  take(pools[ownKind], 3);
  Object.keys(pools)
    .filter((kind) => kind !== ownKind)
    .forEach((kind) => take(pools[kind], 1));
  take(own, 5 - picked.length); // fill any gaps

  return picked;
};

exports.getMediaDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, format } = req.query;

    if (!id || !type) {
      return res.status(400).json({ message: "Missing id or type" });
    }

    const originalType = type;
    let mediaType =
      type === "anime" ? (format === "movie" ? "movie" : "tv") : type;

    let details;
    try {
      details = await fetchFromTMDB(`/${mediaType}/${id}`);
    } catch (err) {
      if (type === "anime" && mediaType === "tv") {
        mediaType = "movie";
        details = await fetchFromTMDB(`/movie/${id}`);
      } else {
        throw err;
      }
    }
    const originalLang = details.original_language || "en";
    const credits = await fetchFromTMDB(`/${mediaType}/${id}/credits`);

    let videos = { results: [] };
    let providers = { results: {} };
    let releaseDates = null;

    try {
      videos = await fetchFromTMDB(`/${mediaType}/${id}/videos`, {
        include_video_language: `${originalLang},en,null`,
      });
    } catch (e) {
      console.log("Videos not found");
    }

    try {
      providers = await fetchFromTMDB(`/${mediaType}/${id}/watch/providers`);
    } catch (e) {
      console.log("Providers not found");
    }

    if (mediaType === "movie") {
      try {
        releaseDates = await fetchFromTMDB(`/${mediaType}/${id}/release_dates`);
      } catch (e) {
        console.log("Release dates not found");
      }
    }

    const trailer = await pickTrailer(videos.results, originalLang);

    const moreVideos = (videos.results || [])
      .filter((v) => v.site === "YouTube" && ["Trailer", "Teaser", "Clip"].includes(v.type))
      .slice(0, 8)
      .map(({ key, name }) => ({ key, name }));

    let photos = [];
    try {
      const images = await fetchFromTMDB(`/${mediaType}/${id}/images`, {
        include_image_language: "en,null",
      });
      photos = (images.backdrops || []).slice(0, 12).map((i) => i.file_path);
    } catch (e) {
      console.log("Images not found");
    }

    let directorName = null;

    if (mediaType === "movie") {
      directorName =
        credits.crew?.find((p) => p.job === "Director")?.name || null;
    } else {
      directorName =
        details.created_by?.[0]?.name ||
        credits.crew?.find((p) => p.job === "Series Director")?.name ||
        credits.crew?.find((p) => p.job === "Director")?.name ||
        credits.crew?.find((p) => p.job === "Original Story")?.name ||
        credits.crew?.find((p) => p.job === "Writer")?.name ||
        null;
    }

    let ageRating = null;

    let contentRatings = null;

    if (mediaType === "tv") {
      try {
        contentRatings = await fetchFromTMDB(
          `/${mediaType}/${id}/content_ratings`,
        );
      } catch (e) {
        console.log("Content ratings not found");
      }
    }

    if (mediaType === "movie" && releaseDates?.results) {
      const indiaRelease = releaseDates.results.find(
        (r) => r.iso_3166_1 === "IN",
      );
      ageRating = indiaRelease?.release_dates?.[0]?.certification || null;
    }

    if (mediaType === "tv" && contentRatings?.results) {
      const indiaRating = contentRatings.results.find(
        (r) => r.iso_3166_1 === "IN",
      );
      ageRating = indiaRating?.rating || null;
    }

    if (!ageRating) {
      if (mediaType === "movie" && releaseDates?.results) {
        const usRelease = releaseDates.results.find(
          (r) => r.iso_3166_1 === "US",
        );
        ageRating = usRelease?.release_dates?.[0]?.certification || null;
      }

      if (mediaType === "tv" && contentRatings?.results) {
        const usRating = contentRatings.results.find(
          (r) => r.iso_3166_1 === "US",
        );
        ageRating = usRating?.rating || null;
      }
    }
    if (!ageRating || ageRating.trim() === "") {
      ageRating = "NR";
    }

    let keywords = { keywords: [] };
    let similar = { results: [] };

    try {
      keywords = await fetchFromTMDB(`/${mediaType}/${id}/keywords`);
    } catch (e) {
      console.log("Keywords not found");
    }

    try {
      similar = await fetchFromTMDB(`/${mediaType}/${id}/similar`);
    } catch (e) {
      console.log("Similar titles not found");
    }

    let relatedcontent = {
      kind: null,
      title: null,
      results: [],
    };

    if (mediaType === "movie" && details.belongs_to_collection?.id) {
      try {
        const collection = await fetchFromTMDB(
          `/collection/${details.belongs_to_collection.id}`,
        );
        const parts = (collection.parts || [])
          .filter((movie) => movie.id !== details.id)
          .sort((a, b) =>
            (a.release_date || "").localeCompare(b.release_date || ""),
          )
          .map((movie) => ({ ...movie, media_type: "movie" }));

        if (parts.length) {
          relatedcontent = {
            kind: "collection",
            title: collection.name,
            results: parts,
          };
        }
      } catch (err) {
        console.log("Collection not found:", err.message);
      }
    }

    if (mediaType === "tv") {
      const seasons = (details.seasons || []).filter(
        (s) => s.season_number > 0,
      );
      if (seasons.length) {
        relatedcontent = {
          kind: "seasons",
          title: "Seasons",
          results: seasons,
        };
      }
    }

    const { keyPeople, results: peopleResults } = await getRelatedByPeople({
      details,
      mediaType,
      credits,
      fetch: cachedTMDB,
    });

    // Genre-based picks are only a fallback for when nothing shares a person.
    if (!relatedcontent.kind && !peopleResults.length) {
      relatedcontent = {
        kind: "mixed",
        title: "More Like This",
        results: await getMoreLikeThis({
          details,
          mediaType,
          isAnime:
            originalType === "anime" ||
            (originalLang === "ja" && details.genres?.some((g) => g.id === 16)),
          similar: similar.results || [],
        }),
      };
    }

    // Normalize keywords (movie vs tv difference)
    const keywordList = keywords.keywords || keywords.results || [];

    let vibeRelated = similar.results || [];
    try {
      const recs = await fetchFromTMDB(`/${mediaType}/${id}/recommendations`);
      if (recs.results?.length) vibeRelated = recs.results;
    } catch (e) {
      console.log("Recommendations not found");
    }

    const vibeChart = buildVibeChart({
      genres: details.genres,
      keywords: keywordList,
      related: vibeRelated,
    });

    const targetRegion = (
      req.query.region ||
      req.query.countryCode ||
      "IN"
    ).toUpperCase();

    let releaseDate = details.release_date || details.first_air_date || null;
    let isInTheatre = false;
    let isUpcomingInTheatre = false;
    let theatricalReleaseDate = null;

    // Strict rule: TV Shows and Anime series CANNOT have theatrical releases
    if (mediaType === "movie") {
      releaseDate = pickRegionDate(
        releaseDates,
        targetRegion,
        details.release_date,
      );
      theatricalReleaseDate = releaseDate;

      if (releaseDate) {
        const days =
          (Date.parse(releaseDate) - Date.parse(todayIn(targetRegion))) / 86400000;
        isInTheatre = days <= 7 && days >= -45;
        isUpcomingInTheatre = days > 0 && days <= 120;
      }
    }

    if (relatedcontent.kind !== "seasons") {
      relatedcontent.results = await addReleaseInfo(
        relatedcontent.results,
        targetRegion,
      );
    }

    const peopleRelated = {
      kind: "people",
      title: "More From the Cast & Crew",
      results: await addReleaseInfo(peopleResults, targetRegion),
    };

    let duration = null;
    let totalSeasons = null;
    let totalEpisodes = null;
    let episodeRuntime = null;
    let status = details.status || null;

    if (mediaType === "movie") {
      duration = details.runtime;
    } else {
      totalSeasons = details.number_of_seasons;
      totalEpisodes = details.number_of_episodes;
      if (
        Array.isArray(details.episode_run_time) &&
        details.episode_run_time.length > 0
      ) {
        episodeRuntime = Math.max(...details.episode_run_time);
      } else if (details.last_episode_to_air?.runtime) {
        episodeRuntime = details.last_episode_to_air.runtime;
      } else if (details.seasons?.[0]?.episode_count) {
        episodeRuntime = details.seasons[0].episode_run_time?.[0] || null;
      }
    }

    const regionalPlatforms = providers.results?.[targetRegion] || null;

    res.json({
      id: details.id,
      type: originalType,
      name: details.title || details.name,
      overview: details.overview,
      tmdb_rating: details.vote_average,
      nextEpisodeDate: details.next_episode_to_air?.air_date || null,

      images: {
        poster: details.poster_path,
        backdrop: details.backdrop_path,
      },

      trailer: trailer
        ? `https://www.youtube.com/watch?v=${trailer.key}`
        : null,

      director: directorName,

      country: details.production_countries,
      language: details.original_language,
      ageRating,

      // 🎬 Movie specific
      duration, // minutes

      // 📺 TV / Anime specific
      totalSeasons,
      totalEpisodes,
      episodeRuntime,
      status,

      relatedcontent,
      peopleRelated,
      keyPeople,

      videos: moreVideos,
      photos,
      seasons: (details.seasons || [])
        .filter((s) => s.season_number > 0 && s.episode_count > 0)
        .map(({ season_number, episode_count }) => ({ season_number, episode_count })),
      nextEpisode: details.next_episode_to_air || null,
      lastEpisode: details.last_episode_to_air || null,

      cast: credits.cast || [],
      crew: credits.crew || [],

      productionHouses: details.production_companies,

      platforms: regionalPlatforms,

      theatreStatus: {
        releaseDate,
        theatricalReleaseDate,
        isInTheatre,
        isUpcomingInTheatre,
        // True only if TMDB lists a cinema release for this country.
        hasCinemaRelease: Boolean(
          releaseDates?.results
            ?.find((r) => r.iso_3166_1 === targetRegion)
            ?.release_dates?.some((d) => d.type === 2 || d.type === 3),
        ),
        region: targetRegion,
      },

      vibeChart,
    });
  } catch (error) {
    console.error("DETAIL ERROR:", error.response?.data || error.message);
    res.status(500).json({ message: "Failed to fetch media details" });
  }
};

exports.getAllGenres = async (req, res) => {
  try {
    if (memCache["genres"]) {
      return res.json(memCache["genres"]);
    }

    const movieGenres = await fetchFromTMDB("/genre/movie/list");
    const tvGenres = await fetchFromTMDB("/genre/tv/list");

    const map = new Map();

    movieGenres.genres.forEach((g) => map.set(g.id, g));
    tvGenres.genres.forEach((g) => map.set(g.id, g));

    // Combined TV genres are already covered by the separate movie genres.
    Object.keys(TV_SPLIT).forEach((id) => map.delete(Number(id)));
    const genres = Array.from(map.values());
    memCache["genres"] = genres;

    res.json(genres);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch genres" });
  }
};

exports.getAllCountries = async (req, res) => {
  try {
    if (memCache["countries"]) {
      return res.json(memCache["countries"]);
    }

    const countries = await fetchFromTMDB("/configuration/countries");

    const result = countries.map((c) => ({
      code: c.iso_3166_1,
      name: c.english_name,
    }));
    memCache["countries"] = result;

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch countries" });
  }
};

exports.getAllLanguages = async (req, res) => {
  try {
    if (memCache["languages"]) {
      return res.json(memCache["languages"]);
    }

    const data = await fetchFromTMDB("/configuration/languages");

    const result = data.map((l) => ({
      code: l.iso_639_1,
      name: l.english_name,
    }));
    memCache["languages"] = result;

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch languages" });
  }
};

exports.getMediaByGenre = async (req, res) => {
  try {
    const { genreId, page = 1, mediaType = "all" } = req.query;

    if (!genreId && mediaType !== "anime") {
      return res.status(400).json({ message: "Missing genreId" });
    }
    if (!["all", "movie", "tv", "anime"].includes(mediaType)) {
      return res.status(400).json({ message: "Invalid mediaType" });
    }

    const types =
      mediaType === "all"
        ? ["movie", "tv"]
        : [mediaType === "movie" ? "movie" : "tv"];

    const settled = await Promise.allSettled(
      types.map(async (type) => {
        const filter = genreId
          ? await genreParams(type, genreId, fetchFromTMDB)
          : {};
        if (!filter) return [];

        const params = {
          page,
          ...filter,
          sort_by: "popularity.desc",
          "vote_count.gte": 50,
          include_adult: false,
        };
        if (mediaType === "anime") {
          params.with_genres = params.with_genres
            ? `${params.with_genres},16`
            : "16";
          params.with_original_language = "ja";
        }

        const data = await fetchFromTMDB(`/discover/${type}`, params);
        return (data.results || []).map((item) => ({
          ...item,
          media_type: type,
        }));
      }),
    );

    if (settled.every((r) => r.status === "rejected")) throw settled[0].reason;

    // Mix movies and shows instead of listing all movies first.
    const lists = settled.map((r) => (r.status === "fulfilled" ? r.value : []));
    const length = Math.max(...lists.map((list) => list.length));
    let merged = Array.from({ length }, (_, i) => lists.map((list) => list[i]))
      .flat()
      .filter(Boolean);
    merged = await addWatchHubRatings(merged);

    res.json({ results: merged, page: Number(page) });
  } catch (error) {
    console.error("Genre API Error:", error.message);
    res.status(500).json({ message: "Failed to fetch media by genre" });
  }
};

exports.getMediaByCountry = async (req, res) => {
  try {
    const { countryCode, page = 1, mediaType = "all" } = req.query;

    if (!countryCode) {
      return res.status(400).json({ message: "Missing countryCode" });
    }

    let params = { page };
    let endpoints = [];

    if (mediaType === "movie") {
      endpoints = ["/discover/movie"];
      params.with_origin_country = countryCode;
    } else if (mediaType === "tv") {
      endpoints = ["/discover/tv"];
      params.with_origin_country = countryCode;
    } else if (mediaType === "anime") {
      endpoints = ["/discover/tv"];
      params.with_origin_country = countryCode;
      params.with_genres = 16;
      params.with_original_language = "ja";
    } else if (mediaType === "all") {
      endpoints = ["/discover/movie", "/discover/tv"];
      params.with_origin_country = countryCode;
    } else {
      return res.status(400).json({ message: "Invalid mediaType" });
    }

    let results = await Promise.allSettled(
      endpoints.map((ep) => fetchFromTMDB(ep, params)),
    );

    let merged = results
      .filter((r) => r.status === "fulfilled")
      .flatMap((r) => r.value.results);
    merged = await addWatchHubRatings(merged);
    res.json({
      results: merged,
      page: Number(page),
    });
  } catch (error) {
    console.error("Country API Error:", error.message);
    res.status(500).json({ message: "Failed to fetch media by country" });
  }
};

exports.getMediaByLanguage = async (req, res) => {
  try {
    const { languageCode, page = 1, mediaType = "all" } = req.query;

    if (!languageCode) {
      return res.status(400).json({
        message: "Missing languageCode",
      });
    }

    let params = {
      page,
      with_original_language: languageCode,
    };

    let endpoints = [];

    if (mediaType === "movie") {
      endpoints = ["/discover/movie"];
    } else if (mediaType === "tv") {
      endpoints = ["/discover/tv"];
    } else if (mediaType === "anime") {
      endpoints = ["/discover/tv"];

      params.with_genres = 16;
      params.with_original_language = "ja";
    } else if (mediaType === "all") {
      endpoints = ["/discover/movie", "/discover/tv"];
    } else {
      return res.status(400).json({
        message: "Invalid mediaType",
      });
    }

    const results = await Promise.allSettled(
      endpoints.map((ep) => fetchFromTMDB(ep, params)),
    );

    let merged = results
      .filter((r) => r.status === "fulfilled")
      .flatMap((r) => r.value.results);

    merged = merged.map((item) => ({
      ...item,
      media_type: item.first_air_date ? "tv" : "movie",
    }));
    merged = await addWatchHubRatings(merged);

    res.json({
      results: merged,
      page: Number(page),
    });
  } catch (error) {
    console.error("Language API Error:", error.message);

    res.status(500).json({
      message: "Failed to fetch media by language",
    });
  }
};

exports.getExploreCategories = async (req, res) => {
  try {
    const { category, page = 1, mediaType = "all" } = req.query;

    let params = {
      page,
      sort_by: "popularity.desc",
      include_adult: false,
    };

    let endpoints = [];

    if (mediaType === "movie") {
      endpoints = ["/discover/movie"];
    } else if (mediaType === "tv") {
      endpoints = ["/discover/tv"];
    } else {
      endpoints = ["/discover/movie", "/discover/tv"];
    }

    switch (category) {
      case "family":
        params.with_genres = "10751";

        params["vote_average.gte"] = 6.5;

        params.sort_by = "popularity.desc";

        break;

      case "awards":
        params["vote_average.gte"] = 7.5;

        params["vote_count.gte"] = 500;

        params.sort_by = "vote_average.desc";

        break;

      case "gems":
        params["vote_average.gte"] = 7.2;

        params["vote_count.gte"] = 20;
        params["vote_count.lte"] = 1500;

        params["primary_release_date.gte"] = "1980-01-01";
        params["primary_release_date.lte"] = "2016-01-01";

        params["first_air_date.gte"] = "1980-01-01";
        params["first_air_date.lte"] = "2016-01-01";

        params.sort_by = "vote_average.desc";

        break;

      case "anime":
        endpoints = ["/discover/tv"];
        params.with_genres = 16;
        params.with_original_language = "ja";
        break;

      case "franchise":
        params.sort_by = "popularity.desc";
        params["vote_count.gte"] = 500;
        break;

      default:
        return res.status(400).json({
          message: "Invalid category",
        });
    }

    const results = await Promise.allSettled(
      endpoints.map((ep) => fetchFromTMDB(ep, params)),
    );

    let merged = results
      .filter((r) => r.status === "fulfilled")
      .flatMap((r) => r.value.results);

    merged = merged.map((item) => ({
      ...item,
      media_type: item.first_air_date ? "tv" : "movie",
    }));
    merged = await addWatchHubRatings(merged);

    res.json({
      results: merged,
      page: Number(page),
    });
  } catch (error) {
    console.error(
      "Explore Categories Error:",
      error.response?.data || error.message,
    );

    res.status(500).json({
      message: "Failed to fetch explore categories",
    });
  }
};

exports.searchMedia = async (req, res) => {
  try {
    const { query, genreId, category, countryCode, languageCode } = req.query;

    if (!query || !query.trim()) {
      return res.json([]);
    }

    const hasFilter = Boolean(
      genreId || category || countryCode || languageCode,
    );
    const pagesToFetch = hasFilter ? [1, 2] : [1];

    const responses = await Promise.allSettled(
      pagesToFetch.map((p) =>
        fetchFromTMDB("/search/multi", {
          query: query.trim(),
          page: p,
          include_adult: false,
        }),
      ),
    );

    let allItems = [];
    for (const r of responses) {
      if (r.status === "fulfilled" && r.value?.results) {
        allItems.push(...r.value.results);
      }
    }

    // Deduplicate and filter movies/tv with valid titles
    const seen = new Set();
    let results = [];
    for (const item of allItems) {
      if (
        !seen.has(item.id) &&
        (item.media_type === "movie" || item.media_type === "tv") &&
        (item.title || item.name)
      ) {
        seen.add(item.id);
        results.push(item);
      }
    }

    // Apply genre filter
    if (genreId) {
      const gId = Number(genreId);
      results = results.filter((item) => item.genre_ids?.includes(gId));
    }

    // Apply category filter
    if (category) {
      const cat = category.toLowerCase();
      if (cat === "family") {
        results = results.filter((item) => item.genre_ids?.includes(10751));
      } else if (cat === "anime") {
        results = results.filter(
          (item) =>
            (item.genre_ids?.includes(16) || item.genre_ids?.includes(10765)) &&
            (item.original_language === "ja" ||
              item.origin_country?.includes("JP")),
        );
      } else if (cat === "awards") {
        results = results.filter((item) => (item.vote_average || 0) >= 7.0);
      } else if (cat === "gems") {
        results = results.filter((item) => (item.vote_average || 0) >= 6.8);
      }
    }

    // Apply country filter
    if (countryCode) {
      const code = countryCode.toLowerCase();
      results = results.filter((item) =>
        item.origin_country?.some((c) => c.toLowerCase() === code),
      );
    }

    // Apply language filter
    if (languageCode) {
      const lang = languageCode.toLowerCase();
      results = results.filter(
        (item) => item.original_language?.toLowerCase() === lang,
      );
    }

    results = await addWatchHubRatings(results);
    res.json(results.slice(0, 15));
  } catch (error) {
    console.error("Search failed:", error.message);
    res.status(500).json({
      message: "Search failed",
    });
  }
};

const normalizeSectionItems = (
  items,
  fallbackType = "movie",
  ratingMap = {},
  regionalReleaseDates = {},
) => {
  return (items || [])
    .filter((item) => item && (item.title || item.name) && item.poster_path)
    .map((item) => {
      const mediaIdStr = item.id?.toString();
      const ratingInfo = ratingMap[mediaIdStr] || null;

      return {
        ...item,
        release_date:
          regionalReleaseDates[String(item.id)] ||
          item.release_date ||
          item.first_air_date ||
          null,
        media_type:
          item.media_type ||
          (item.first_air_date
            ? "tv"
            : item.release_date
              ? "movie"
              : fallbackType),
        watchhub_rating: ratingInfo,
      };
    });
};

const getRowSection = async (req, res) => {
  const { type = "all", section, scope = "global" } = req.query;
  const region = (req.query.region || "IN").toUpperCase();
  const cacheKey = `home_sections_row_${section}_${type}_${scope}_${region}`;

  if (memCache[cacheKey]?.expiry > Date.now()) {
    return res.json(memCache[cacheKey].data);
  }

  const day = (offset) =>
    addDays(todayIn(region), offset);
  const isLocal = scope === "country";

  let kinds = type === "all" ? ["movie", "tv"] : [type];
  if (section === "inTheatres") kinds = ["movie"];
  if (section === "newOnOtt" && type === "all") kinds = ["tv", "anime"];

  const theme = section?.startsWith("seasonal-") ? section.slice(9) : null;
  const keywordNames = {
    christmas: "christmas",
    newyear: "new year's eve",
    valentine: "valentine's day",
    halloween: "halloween",
  };
  let keywordId;

  if (keywordNames[theme]) {
    try {
      const found = await fetchFromTMDB("/search/keyword", {
        query: keywordNames[theme],
      });
      keywordId = found.results?.[0]?.id;
    } catch {}
    if (!keywordId) {
      return res.status(500).json({ message: "Failed to fetch season" });
    }
  }

  const paramsFor = (kind) => {
    if (theme) {
      const genres = {
        winter: ["10751|14", "10751|10765", "16,10765"],
        spring: ["10749|35", "35", "16,35"],
        summer: ["12|28", "10759", "16,10759"],
        monsoon: ["10749|9648", "9648|18", "16,18"],
        autumn: ["9648|53", "9648|80", "16,9648"],
        holi: ["35|10751", "35|10751", "16,35"],
        diwali: ["10751|35", "10751|35", "16,10751"],
      };
      const index = ["movie", "tv", "anime"].indexOf(kind);
      if (!keywordId && !genres[theme]) return null;

      return {
        sort_by: "popularity.desc",
        include_adult: false,
        "vote_count.gte": 20,
        ...(keywordId
          ? { with_keywords: keywordId }
          : { with_genres: genres[theme][index] }),
        ...(["holi", "diwali"].includes(theme)
          ? { with_original_language: "hi" }
          : {}),
        ...(kind === "anime"
          ? {
              with_original_language: "ja",
              with_genres: keywordId ? 16 : genres[theme][2],
            }
          : {}),
      };
    }

    const isMovie = kind === "movie";
    const dateKey = isMovie ? "primary_release_date" : "first_air_date";
    const anime =
      kind === "anime" ? { with_genres: 16, with_original_language: "ja" } : {};
    const platform = (ids) => ({
      with_watch_providers: ids,
      watch_region: region,
    });

    const options = {
      trending: isMovie
        ? { [`${dateKey}.gte`]: day(-120), [`${dateKey}.lte`]: day(0) }
        : { "first_air_date.gte": day(-30), "first_air_date.lte": day(0) },
      topRated: { sort_by: "vote_average.desc", "vote_count.gte": 100 },
      newThisWeek: { [`${dateKey}.gte`]: day(-7), [`${dateKey}.lte`]: day(0) },
      upcoming: {
        [`${dateKey}.gte`]: day(1),
        sort_by: isMovie ? "primary_release_date.asc" : "first_air_date.asc",
      },
      inTheatres: {
        region,
        with_release_type: "2|3",
        "release_date.gte": day(-45),
        "release_date.lte": day(0),
      },
      newOnOtt: {
        "first_air_date.gte": day(-14),
        "first_air_date.lte": day(0),
        ...(kind === "tv"
          ? { without_genres: "16,10763,10764,10766,10767" }
          : {}),
        ...(isLocal
          ? { watch_region: region, with_watch_monetization_types: "flatrate" }
          : {}),
      },
      hiddenGems: {
        sort_by: "vote_average.desc",
        "vote_average.gte": 7,
        "vote_count.gte": 20,
        "vote_count.lte": 1000,
      },
      netflix: platform("8"),
      jiohotstar: platform("122|232|337"),
      prime: platform("119|9"),
    };

    if (section?.startsWith("ott-")) {
      options[section] = {
        ...platform(section.slice(4)),
        with_watch_monetization_types: "flatrate|free|ads",
      };
    }

    if (!options[section]) return null;

    const byOrigin = isLocal && !["inTheatres", "newOnOtt"].includes(section);

    // "Upcoming in your country" means releasing there, not produced there.
    if (section === "upcoming" && isLocal && isMovie) {
      return {
        sort_by: "popularity.desc",
        include_adult: false,
        region,
        with_release_type: "2|3",
        "release_date.gte": day(1),
      };
    }

    return {
      sort_by: "popularity.desc",
      include_adult: false,
      ...(byOrigin ? { with_origin_country: region } : {}),
      ...anime,
      ...options[section],
    };
  };

  if (!paramsFor(kinds[0])) {
    return res.status(400).json({ message: "Invalid section" });
  }

  try {
    const responses = await Promise.allSettled(
      kinds.map((kind) =>
        fetchFromTMDB(
          `/discover/${kind === "movie" ? "movie" : "tv"}`,
          paramsFor(kind),
        ),
      ),
    );

    if (responses.every((r) => r.status === "rejected")) {
      throw responses[0].reason;
    }

    const lists = responses.map((r, i) =>
      r.status === "fulfilled"
        ? (r.value.results || []).map((x) => ({ ...x, media_type: kinds[i] }))
        : [],
    );

    let items = Array.from(
      { length: Math.max(...lists.map((l) => l.length)) },
      (_, i) => lists.map((l) => l[i]),
    )
      .flat()
      .filter(Boolean)
      .slice(0, 20);

    items = await addReleaseInfo(items, region);

    const today = day(0);
    const dateOf = (x) =>
      x.next_episode_date || x.release_date || x.first_air_date || "";

    if (section === "upcoming") {
      const period = String(req.query.period || "all");
      const periodDays = { week: 7, month: 30, year: 365 };
      const endDate = periodDays[period]
        ? addDays(todayIn(region), periodDays[period])
        : null;

      items = items
        .filter((x) => {
          const releaseDate = dateOf(x);
          if (!releaseDate) return period === "all";
          return releaseDate > today && (!endDate || releaseDate <= endDate);
        })
        .sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
    }
    if (section === "topRated" || section === "hiddenGems") {
      items.sort((a, b) => b.vote_average - a.vote_average);
    }

    const ratingMap = await getWatchHubRatingMap(items);
    const data = normalizeSectionItems(items, "movie", ratingMap);

    memCache[cacheKey] = { data, expiry: Date.now() + 5 * 60 * 1000 };
    res.json(data);
  } catch (error) {
    console.error("Row section error:", error.message);
    res.status(500).json({ message: "Failed to fetch section" });
  }
};

exports.getHomeSections = async (req, res) => {
  if (req.query.section) return getRowSection(req, res);
  try {
    const { type = "all" } = req.query;
    const targetRegion = (
      req.query.region ||
      req.query.countryCode ||
      "IN"
    ).toUpperCase();
    const cacheKey = `home_sections_${type}_${targetRegion}`;
    const now = Date.now();

    if (memCache[cacheKey] && memCache[cacheKey].expiry > now) {
      return res.json(memCache[cacheKey].data);
    }

    // 1. Trending Now
    const trendingEp =
      type === "movie"
        ? "/trending/movie/day"
        : type === "tv"
          ? "/trending/tv/day"
          : type === "anime"
            ? "/discover/tv"
            : "/trending/all/day";
    const trendingParams =
      type === "anime"
        ? {
            with_genres: 16,
            with_original_language: "ja",
            sort_by: "popularity.desc",
          }
        : {};

    // 2. Top Rated
    const topRatedEp =
      type === "movie"
        ? "/movie/top_rated"
        : type === "tv"
          ? "/tv/top_rated"
          : type === "anime"
            ? "/discover/tv"
            : "/movie/top_rated";
    const topRatedParams =
      type === "anime"
        ? {
            with_genres: 16,
            with_original_language: "ja",
            sort_by: "vote_average.desc",
            "vote_count.gte": 200,
          }
        : {};

    // 3. Popular This Week
    const popWeekEp =
      type === "movie"
        ? "/trending/movie/week"
        : type === "tv"
          ? "/trending/tv/week"
          : type === "anime"
            ? "/discover/tv"
            : "/trending/all/week";
    const popWeekParams =
      type === "anime"
        ? {
            with_genres: 16,
            with_original_language: "ja",
            sort_by: "popularity.desc",
            page: 2,
          }
        : {};

    // 4. Upcoming
    const todayStr = todayIn(targetRegion);
    const upcomingEp =
      type === "tv"
        ? "/discover/tv"
        : type === "anime"
          ? "/discover/tv"
          : "/movie/upcoming";
    const upcomingParams =
      type === "tv"
        ? { "first_air_date.gte": todayStr, sort_by: "popularity.desc" }
        : type === "anime"
          ? {
              with_genres: 16,
              with_original_language: "ja",
              "first_air_date.gte": todayStr,
              sort_by: "popularity.desc",
            }
          : {};

    // 5. Hidden Gems
    const gemEp =
      type === "tv" || type === "anime" ? "/discover/tv" : "/discover/movie";
    const gemParams =
      type === "anime"
        ? {
            with_genres: 16,
            with_original_language: "ja",
            "vote_average.gte": 7.6,
            "vote_count.gte": 30,
            "vote_count.lte": 2000,
            sort_by: "vote_average.desc",
          }
        : {
            "vote_average.gte": 7.4,
            "vote_count.gte": 40,
            "vote_count.lte": 2000,
            sort_by: "vote_average.desc",
          };

    // 6. Don't Miss These on Netflix
    const netflixEp = type === "movie" ? "/discover/movie" : "/discover/tv";
    const netflixParams = {
      with_watch_providers: "8",
      watch_region: "IN",
      sort_by: "popularity.desc",
      ...(type === "anime"
        ? { with_genres: 16, with_original_language: "ja" }
        : {}),
    };

    // 7. Don't Miss These on JioHotstar
    const hotstarEp = type === "movie" ? "/discover/movie" : "/discover/tv";
    const hotstarParams = {
      with_watch_providers: "122|232|337",
      watch_region: "IN",
      sort_by: "popularity.desc",
      ...(type === "anime" ? { with_genres: 16 } : {}),
    };

    // 8. Don't Miss These on Prime
    const primeEp = type === "movie" ? "/discover/movie" : "/discover/tv";
    const primeParams = {
      with_watch_providers: "119|9",
      watch_region: "IN",
      sort_by: "popularity.desc",
      ...(type === "anime" ? { with_genres: 16 } : {}),
    };

    // 9. Don't Miss These on Crunchyroll
    const crEp = type === "movie" ? "/discover/movie" : "/discover/tv";
    const crParams =
      type === "movie"
        ? {
            with_genres: 16,
            with_original_language: "ja",
            sort_by: "popularity.desc",
          }
        : type === "anime"
          ? {
              with_genres: 16,
              with_original_language: "ja",
              sort_by: "popularity.desc",
              page: 3,
            }
          : {
              with_watch_providers: "283",
              watch_region: "IN",
              sort_by: "popularity.desc",
            };

    const [tRes, trRes, pwRes, uRes, hgRes, nRes, jhRes, pRes, cRes] =
      await Promise.allSettled([
        fetchFromTMDB(trendingEp, trendingParams),
        fetchFromTMDB(topRatedEp, topRatedParams),
        fetchFromTMDB(popWeekEp, popWeekParams),
        fetchFromTMDB(upcomingEp, upcomingParams),
        fetchFromTMDB(gemEp, gemParams),
        fetchFromTMDB(netflixEp, netflixParams),
        fetchFromTMDB(hotstarEp, hotstarParams),
        fetchFromTMDB(primeEp, primeParams),
        fetchFromTMDB(crEp, crParams),
      ]);

    // Report a real outage instead of caching empty rows.
    const all = [tRes, trRes, pwRes, uRes, hgRes, nRes, jhRes, pRes, cRes];
    if (all.every((r) => r.status === "rejected")) throw all[0].reason;

    const allRawItems = [
      ...(tRes.status === "fulfilled" ? tRes.value.results || [] : []),
      ...(trRes.status === "fulfilled" ? trRes.value.results || [] : []),
      ...(pwRes.status === "fulfilled" ? pwRes.value.results || [] : []),
      ...(uRes.status === "fulfilled" ? uRes.value.results || [] : []),
      ...(hgRes.status === "fulfilled" ? hgRes.value.results || [] : []),
      ...(nRes.status === "fulfilled" ? nRes.value.results || [] : []),
      ...(jhRes.status === "fulfilled" ? jhRes.value.results || [] : []),
      ...(pRes.status === "fulfilled" ? pRes.value.results || [] : []),
      ...(cRes.status === "fulfilled" ? cRes.value.results || [] : []),
    ];

    const ratingMap = await getWatchHubRatingMap(allRawItems);
    const fallbackType = type === "anime" ? "tv" : type;

    const names = [
      "trending",
      "topRated",
      "popularThisWeek",
      "upcoming",
      "hiddenGems",
      "netflix",
      "jiohotstar",
      "prime",
      "crunchyroll",
    ];
    const settled = [tRes, trRes, pwRes, uRes, hgRes, nRes, jhRes, pRes, cRes];

    const sections = Object.fromEntries(
      await Promise.all(
        settled.map(async (r, i) => {
          const raw = r.status === "fulfilled" ? r.value.results || [] : [];
          const dated = await addReleaseInfo(raw, targetRegion);
          return [
            names[i],
            normalizeSectionItems(
              dated,
              names[i] === "crunchyroll" ? "tv" : fallbackType,
              ratingMap,
            ),
          ];
        }),
      ),
    );

    memCache[cacheKey] = {
      data: sections,
      expiry: now + 5 * 60 * 1000, // 5 minutes cache
    };

    res.json(sections);
  } catch (error) {
    console.error("Home sections error:", error.message);
    res.status(500).json({ message: "Failed to fetch home sections" });
  }
};
