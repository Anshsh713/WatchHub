import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import API from "../../Services/Axios_api";

const FranchiseContext = createContext();

export const FranchiseProvider = ({ children }) => {
  const [franchises, setFranchises] = useState([]);
  const [myFollowing, setMyFollowing] = useState([]);
  const [followingIds, setFollowingIds] = useState([]);
  const [currentFranchise, setCurrentFranchise] = useState(null);
  const [franchiseContent, setFranchiseContent] = useState([]);
  const [loading, setLoading] = useState(false);
  const [contentLoading, setContentLoading] = useState(false);
  const [error, setError] = useState(null);
  const [contentPage, setContentPage] = useState(1);
  const [hasMoreContent, setHasMoreContent] = useState(false);
  const [loadingMoreContent, setLoadingMoreContent] = useState(false);
  const [contentCounts, setContentCounts] = useState({
    total: 0,
    movies: 0,
    tvShows: 0,
    filteredTotal: 0,
  });
  const latestContentRequestRef = useRef(0);

  // Fetch all franchises with optional sorting and sourceType filtering
  const fetchFranchises = useCallback(
    async (sort = "followers", sourceType = "") => {
      try {
        setLoading(true);
        setError(null);
        const params = {};
        if (sort) params.sort = sort;
        if (sourceType) params.sourceType = sourceType;

        const res = await API.get("/franchises", { params });
        setFranchises(res.data || []);
      } catch (err) {
        console.error("Failed to fetch franchises:", err);
        setError(err.response?.data?.message || "Failed to fetch franchises");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Fetch franchises followed by current user
  const fetchMyFollowing = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setMyFollowing([]);
      setFollowingIds([]);
      return;
    }
    try {
      const res = await API.get("/franchises/my/following");
      const list = res.data || [];
      setMyFollowing(list);
      setFollowingIds(list.map((item) => item._id || item.id));
    } catch (err) {
      console.error("Failed to fetch following franchises:", err);
    }
  }, []);

  // Fetch single franchise details by slug
  const fetchFranchiseDetails = useCallback(async (slug) => {
    try {
      setLoading(true);
      setError(null);
      const res = await API.get(`/franchises/${slug}`);
      setCurrentFranchise(res.data);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch franchise details:", err);
      setError(err.response?.data?.message || "Franchise not found");
      setCurrentFranchise(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchFranchiseContent = useCallback(
    async (
      slug,
      {
        page = 1,
        search = "",
        type = "all",
        sort = "release",
        append = false,
      } = {},
    ) => {
      const requestId = ++latestContentRequestRef.current;
      try {
        if (append) setLoadingMoreContent(true);
        else setContentLoading(true);
        setError(null);

        const res = await API.get(`/franchises/${slug}/content`, {
          params: {
            page,
            type,
            sort,
            ...(search.trim() ? { search: search.trim() } : {}),
          },
        });

        // Ignore stale responses if user changed slug/filter/sort mid-flight
        if (requestId !== latestContentRequestRef.current) {
          return res.data || {};
        }

        const data = res.data || {};
        const newResults = data.results || [];

        setFranchiseContent((prev) => {
          if (!append) return newResults;
          const merged = [...prev, ...newResults];
          return Array.from(
            new Map(merged.map((i) => [`${i.media_type}-${i.id}`, i])).values(),
          );
        });
        setContentCounts({
          total: Number(data.total) || 0,
          movies: Number(data.movies) || 0,
          tvShows: Number(data.tvShows) || 0,
          filteredTotal:
            data.filteredTotal != null
              ? Number(data.filteredTotal) || 0
              : Number(data.total) || 0,
        });
        setContentPage(data.page || page);
        setHasMoreContent(Boolean(data.hasMore));
        return data;
      } catch (err) {
        if (requestId !== latestContentRequestRef.current) {
          return { results: [], total: 0, movies: 0, tvShows: 0 };
        }
        console.error("Failed to fetch franchise content:", err);
        setError(err.response?.data?.message || "Failed to fetch content");
        if (!append) {
          setFranchiseContent([]);
          setContentCounts({
            total: 0,
            movies: 0,
            tvShows: 0,
            filteredTotal: 0,
          });
          setHasMoreContent(false);
        }
        return { results: [], total: 0, movies: 0, tvShows: 0 };
      } finally {
        if (requestId === latestContentRequestRef.current) {
          setContentLoading(false);
          setLoadingMoreContent(false);
        }
      }
    },
    [],
  );

  // Fetch every title across all pages (used for "Add Franchise to Collection")
  const fetchAllFranchiseContent = useCallback(
    async (slug, { type = "all", sort = "release", search = "" } = {}) => {
      const res = await API.get(`/franchises/${slug}/content`, {
        params: {
          all: "true",
          type,
          sort,
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });
      return res.data?.results || [];
    },
    [],
  );

  // Follow a franchise
  const followFranchise = async (franchiseId) => {
    try {
      await API.post(`/franchises/follow/${franchiseId}`);
      // Optimistic update
      setFollowingIds((prev) => [...prev, franchiseId]);
      setFranchises((prev) =>
        prev.map((f) =>
          f._id === franchiseId
            ? { ...f, followers: (f.followers || 0) + 1 }
            : f,
        ),
      );
      if (currentFranchise && currentFranchise._id === franchiseId) {
        setCurrentFranchise((prev) => ({
          ...prev,
          followers: (prev.followers || 0) + 1,
        }));
      }
      fetchMyFollowing();
    } catch (err) {
      console.error("Follow franchise failed:", err);
      throw new Error(
        err.response?.data?.message || "Failed to follow franchise",
      );
    }
  };

  // Unfollow a franchise
  const unfollowFranchise = async (franchiseId) => {
    try {
      await API.delete(`/franchises/follow/${franchiseId}`);
      // Optimistic update
      setFollowingIds((prev) => prev.filter((id) => id !== franchiseId));
      setFranchises((prev) =>
        prev.map((f) =>
          f._id === franchiseId
            ? { ...f, followers: Math.max(0, (f.followers || 0) - 1) }
            : f,
        ),
      );
      if (currentFranchise && currentFranchise._id === franchiseId) {
        setCurrentFranchise((prev) => ({
          ...prev,
          followers: Math.max(0, (prev.followers || 0) - 1),
        }));
      }
      fetchMyFollowing();
    } catch (err) {
      console.error("Unfollow franchise failed:", err);
      throw new Error(
        err.response?.data?.message || "Failed to unfollow franchise",
      );
    }
  };

  // Admin / Seed default franchises
  const seedFranchises = async () => {
    try {
      setLoading(true);
      const res = await API.post("/franchises/seed");
      const list = res.data.franchises || [];
      setFranchises(list);
      return list;
    } catch (err) {
      console.error("Seed franchises failed:", err);
      throw new Error("Failed to seed default franchises");
    } finally {
      setLoading(false);
    }
  };

  // Admin: Create new franchise
  const createFranchise = async (franchiseData) => {
    try {
      setLoading(true);
      const res = await API.post("/franchises", franchiseData);
      setFranchises((prev) => [res.data, ...prev]);
      return res.data;
    } catch (err) {
      console.error("Create franchise failed:", err);
      throw new Error(
        err.response?.data?.message || "Failed to create franchise",
      );
    } finally {
      setLoading(false);
    }
  };

  // Admin: Update franchise
  const updateFranchise = async (id, franchiseData) => {
    try {
      setLoading(true);
      const res = await API.put(`/franchises/${id}`, franchiseData);
      setFranchises((prev) => prev.map((f) => (f._id === id ? res.data : f)));
      if (currentFranchise && currentFranchise._id === id) {
        setCurrentFranchise(res.data);
      }
      return res.data;
    } catch (err) {
      console.error("Update franchise failed:", err);
      throw new Error(
        err.response?.data?.message || "Failed to update franchise",
      );
    } finally {
      setLoading(false);
    }
  };

  // Admin: Delete franchise
  const deleteFranchise = async (id) => {
    try {
      setLoading(true);
      await API.delete(`/franchises/${id}`);
      setFranchises((prev) => prev.filter((f) => f._id !== id));
      if (currentFranchise && currentFranchise._id === id) {
        setCurrentFranchise(null);
      }
    } catch (err) {
      console.error("Delete franchise failed:", err);
      throw new Error(
        err.response?.data?.message || "Failed to delete franchise",
      );
    } finally {
      setLoading(false);
    }
  };

  // Admin: Builder, Sources, Watcher & Health
  const buildFranchiseDraft = useCallback(async ({ name, extraTerms = [] }) => {
    const res = await API.post("/franchises/build", { name, extraTerms });
    return res.data;
  }, []);

  const saveBuiltFranchise = useCallback(async (payload) => {
    const res = await API.post("/franchises/build/save", payload);
    setFranchises((prev) => [res.data, ...prev]);
    return res.data;
  }, []);

  const updateFranchiseSources = useCallback(async (id, { add, remove }) => {
    const res = await API.put(`/franchises/${id}/sources`, { add, remove });
    setFranchises((prev) => prev.map((f) => (f._id === id ? res.data : f)));
    setCurrentFranchise((prev) => (prev && prev._id === id ? res.data : prev));
    return res.data;
  }, []);

  const scanFranchiseReleases = useCallback(async (slug) => {
    const res = await API.post(`/franchises/${slug}/scan`);
    return res.data;
  }, []);

  const fetchSuggestionsSummary = useCallback(async () => {
    const res = await API.get("/franchises/suggestions/summary");
    return res.data || [];
  }, []);

  const fetchFranchiseSuggestions = useCallback(async (slug) => {
    const res = await API.get(`/franchises/${slug}/suggestions`);
    return res.data;
  }, []);

  const approveFranchiseSuggestion = useCallback(async (slug, mediaType, tmdbId) => {
    const res = await API.post(
      `/franchises/${slug}/suggestions/${mediaType}/${tmdbId}/approve`,
    );
    return res.data;
  }, []);

  const ignoreFranchiseSuggestion = useCallback(async (slug, mediaType, tmdbId) => {
    const res = await API.post(
      `/franchises/${slug}/suggestions/${mediaType}/${tmdbId}/ignore`,
    );
    return res.data;
  }, []);

  const fetchFranchiseHealth = useCallback(async (run = false) => {
    const res = await API.get("/franchises/health", {
      params: run ? { run: "true" } : {},
    });
    return res.data;
  }, []);

  return (
    <FranchiseContext.Provider
      value={{
        franchises,
        myFollowing,
        followingIds,
        currentFranchise,
        franchiseContent,
        loading,
        contentLoading,
        error,
        fetchFranchises,
        fetchMyFollowing,
        fetchFranchiseDetails,
        fetchFranchiseContent,
        fetchAllFranchiseContent,
        contentCounts,
        followFranchise,
        unfollowFranchise,
        seedFranchises,
        createFranchise,
        updateFranchise,
        deleteFranchise,
        buildFranchiseDraft,
        saveBuiltFranchise,
        updateFranchiseSources,
        scanFranchiseReleases,
        fetchSuggestionsSummary,
        fetchFranchiseSuggestions,
        approveFranchiseSuggestion,
        ignoreFranchiseSuggestion,
        fetchFranchiseHealth,
        contentPage,
        hasMoreContent,
        loadingMoreContent,
        setContentPage,
      }}
    >
      {children}
    </FranchiseContext.Provider>
  );
};

export const useFranchise = () => {
  const context = useContext(FranchiseContext);
  if (!context) {
    throw new Error("useFranchise must be used within a FranchiseProvider");
  }
  return context;
};
