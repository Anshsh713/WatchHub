import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import API from "../services/axiosApi";
import axios from "axios";
const MediaContext = createContext();

export const MediaProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const detailsAbortRef = useRef(null);
  const detailsRequestIdRef = useRef(0);

  const searchAbortRef = useRef(null);
  const searchRequestIdRef = useRef(0);

  const [all, setAll] = useState([]);
  const [movies, setMovies] = useState([]);
  const [tvshow, setTVshow] = useState([]);
  const [anime, setAnime] = useState([]);
  const [mediaDetails, setMediaDetails] = useState(null);
  const [currentType, setCurrentType] = useState(
    localStorage.getItem("mediaType") || "all",
  );
  const [typesofmedia, setTypesofmedia] = useState([]);
  const [genresCache, setGenresCache] = useState([]);
  const [countriesCache, setCountriesCache] = useState([]);
  const [languagesCache, setLanguagesCache] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const [homeSections, setHomeSections] = useState({
    trending: [],
    topRated: [],
    popularThisWeek: [],
    upcoming: [],
    hiddenGems: [],
    netflix: [],
    jiohotstar: [],
    prime: [],
    crunchyroll: [],
  });
  const [homeLoading, setHomeLoading] = useState(false);

  const mediaMap = { all, movie: movies, tv: tvshow, anime };

  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);

  const fetchMedia = async (type = currentType) => {
    try {
      setLoading(true);
      setError(null);

      const [res1, res2, res3, res4] = await Promise.allSettled([
        API.get("/media", { params: { type: "all" } }),
        API.get("/media", { params: { type: "movie" } }),
        API.get("/media", { params: { type: "tv" } }),
        API.get("/media", { params: { type: "anime" } }),
      ]);

      if (res1.status === "fulfilled") setAll(res1.value.data?.results || []);
      if (res2.status === "fulfilled")
        setMovies(res2.value.data?.results || []);
      if (res3.status === "fulfilled")
        setTVshow(res3.value.data?.results || []);
      if (res4.status === "fulfilled") setAnime(res4.value.data?.results || []);

      setCurrentType(type);
      localStorage.setItem("mediaType", type);
    } catch (err) {
      setError("Failed to fetch media");
    } finally {
      setLoading(false);
    }
  };

  const fetchMediaDetails = async (
    media_id,
    media_type,
    region = "IN",
    format = null,
  ) => {
    // 1. Cancel any previous in-flight movie details request
    if (detailsAbortRef.current) {
      detailsAbortRef.current.abort();
    }
    const controller = new AbortController();
    detailsAbortRef.current = controller;
    const requestId = ++detailsRequestIdRef.current;

    // 2. Immediately clear old movie so Spider-Man never shows while Dune loads
    setMediaDetails(null);
    setLoading(true);
    setError(null);

    try {
      const res = await API.get(`/media/${media_id}`, {
        params: {
          type: media_type,
          region,
          ...(format ? { format } : {}),
        },
        signal: controller.signal,
      });

      // 3. Only apply if this is still the latest request
      if (requestId === detailsRequestIdRef.current) {
        setMediaDetails(res.data);
      }
    } catch (err) {
      if (axios.isCancel(err) || err.code === "ERR_CANCELED") {
        return; // User clicked another movie; ignore silently
      }
      if (requestId === detailsRequestIdRef.current) {
        setMediaDetails(null);
        setError("Failed to fetch Media Data");
      }
    } finally {
      if (requestId === detailsRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const fetchGenres = async () => {
    try {
      if (genresCache.length > 0) {
        setTypesofmedia(genresCache);
        return;
      }
      setLoading(true);
      setError(null);

      const res = await API.get("media/genres");
      setGenresCache(res.data);
      setTypesofmedia(res.data);
      setLoading(false);
    } catch (error) {
      setError("Failed to fetch genres");
      setLoading(false);
    }
  };

  const fetchCountries = async () => {
    try {
      if (countriesCache.length > 0) {
        setTypesofmedia(countriesCache);
        return;
      }
      setLoading(true);
      setError(null);

      const res = await API.get("media/countries");
      setCountriesCache(res.data);
      setTypesofmedia(res.data);
      setLoading(false);
    } catch (error) {
      setError("Failed to fetch countries");
      setLoading(false);
    }
  };

  const fetchLanguages = async () => {
    try {
      if (languagesCache.length > 0) {
        setTypesofmedia(languagesCache);
        return;
      }
      setLoading(true);
      setError(null);

      const res = await API.get("media/languages");
      setLanguagesCache(res.data);
      setTypesofmedia(res.data);
      setLoading(false);
    } catch (error) {
      setError("Failed to fetch languages");
      setLoading(false);
    }
  };

  const appendUniqueResults = (prev, incoming) => {
    const seen = new Set(prev.map((item) => item.id));
    const unique = (incoming || []).filter((item) => !seen.has(item.id));
    return [...prev, ...unique];
  };

  const fetchMediaByGenre = async (genreId, newpage = 1, mediaType = "all") => {
    try {
      if (newpage === 1) {
        setLoading(true);
        setResults([]);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      const res = await API.get("/media/genre", {
        params: {
          genreId,
          page: newpage,
          mediaType,
        },
      });

      if (newpage === 1) {
        setResults(res.data.results || []);
      } else {
        setResults((prev) => appendUniqueResults(prev, res.data.results));
      }

      setPage(newpage);
    } catch (error) {
      console.error(error);
      setError("Failed to fetch media by genre");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const fetchMediaByCountry = async (
    countryCode,
    newpage = 1,
    mediaType = "all",
  ) => {
    try {
      if (newpage === 1) {
        setLoading(true);
        setResults([]);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      const res = await API.get("/media/country", {
        params: {
          countryCode,
          page: newpage,
          mediaType,
        },
      });

      if (newpage === 1) {
        setResults(res.data.results || []);
      } else {
        setResults((prev) => appendUniqueResults(prev, res.data.results));
      }

      setPage(newpage);
    } catch (error) {
      console.error(error);
      setError("Failed to fetch media by country");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const fetchMediaByLanguage = async (
    languageCode,
    newpage = 1,
    mediaType = "all",
  ) => {
    try {
      if (newpage === 1) {
        setLoading(true);
        setResults([]);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      const res = await API.get("/media/language", {
        params: {
          languageCode,
          page: newpage,
          mediaType,
        },
      });

      if (newpage === 1) {
        setResults(res.data.results || []);
      } else {
        setResults((prev) => appendUniqueResults(prev, res.data.results));
      }

      setPage(newpage);
    } catch (error) {
      console.error(error);
      setError("Failed to fetch media by language");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const fetchExploreCategory = async (
    category,
    newpage = 1,
    mediaType = "all",
  ) => {
    try {
      if (newpage === 1) {
        setLoading(true);
        setResults([]);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      const res = await API.get("/media/explore", {
        params: {
          category,
          page: newpage,
          mediaType,
        },
      });

      if (newpage === 1) {
        setResults(res.data.results || []);
      } else {
        setResults((prev) => appendUniqueResults(prev, res.data.results));
      }

      setPage(newpage);
    } catch (error) {
      console.error(error);
      setError("Failed to fetch explore category");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const searchMedia = useCallback(async (query, scope = {}) => {
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }

    const trimmed = (query || "").trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    searchAbortRef.current = controller;
    const requestId = ++searchRequestIdRef.current;

    setSearchLoading(true);

    try {
      const params = { query: trimmed };
      if (scope.genreId) params.genreId = scope.genreId;
      if (scope.category) params.category = scope.category;
      if (scope.countryCode) params.countryCode = scope.countryCode;
      if (scope.languageCode) params.languageCode = scope.languageCode;

      const res = await API.get("/media/search", {
        params,
        signal: controller.signal,
      });

      if (requestId === searchRequestIdRef.current) {
        setSearchResults(res.data || []);
        setSearchLoading(false);
      }
    } catch (err) {
      if (axios.isCancel(err) || err.code === "ERR_CANCELED") return;
      if (requestId === searchRequestIdRef.current) {
        setSearchResults([]);
        setSearchLoading(false);
      }
    }
  }, []);

  const fetchHomeSections = async (type = currentType) => {
    try {
      setHomeLoading(true);
      setError(null);
      let region = "IN";
      try {
        const savedLocation = JSON.parse(
          localStorage.getItem("watchhub_user_location") || "{}",
        );
        if (savedLocation.countryCode) region = savedLocation.countryCode;
      } catch {}
      const res = await API.get("/media/home-sections", {
        params: { type, region },
      });
      setHomeSections(res.data || {});
    } catch (err) {
      console.error("Failed to fetch home sections", err);
      setHomeSections({});
      setError("Failed to load home sections");
    } finally {
      setHomeLoading(false);
    }
  };

  useEffect(() => {
    let themeClass = "";
    if (currentType === "movie") themeClass = "theme-movie";
    else if (currentType === "tv") themeClass = "theme-tv";
    else if (currentType === "anime") themeClass = "theme-anime";
    else themeClass = "";

    document.body.className = themeClass;
    localStorage.setItem("mediaType", currentType);
    fetchHomeSections(currentType);
  }, [currentType]);

  useEffect(() => {
    fetchMedia(currentType);
  }, []);

  useEffect(() => {
    const handleReviewUpdate = () => {
      fetchHomeSections(currentType);
      fetchMedia(currentType);
    };

    window.addEventListener("watchhub:reviews-updated", handleReviewUpdate);
    return () =>
      window.removeEventListener(
        "watchhub:reviews-updated",
        handleReviewUpdate,
      );
  }, [currentType]);

  return (
    <MediaContext.Provider
      value={{
        mediaMap,
        loading,
        loadingMore,
        error,
        setCurrentType,
        currentType,
        fetchMedia,
        fetchMediaDetails,
        mediaDetails,
        fetchGenres,
        fetchCountries,
        fetchLanguages,
        typesofmedia,
        fetchMediaByGenre,
        fetchMediaByCountry,
        fetchMediaByLanguage,
        fetchExploreCategory,
        searchMedia,
        searchResults,
        searchLoading,
        results,
        page,
        homeSections,
        homeLoading,
        fetchHomeSections,
      }}
    >
      {children}
    </MediaContext.Provider>
  );
};

export const useMedia = () => useContext(MediaContext);
