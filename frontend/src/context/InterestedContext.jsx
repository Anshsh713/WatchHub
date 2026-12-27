import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import API from "../services/axiosApi";
import { useLocationContext } from "./LocationContext";

const InterestedContext = createContext();
const interestKey = (tmdbType, tmdbId) => `${tmdbType}-${tmdbId}`;

const keyOfRow = (tmdbType, tmdbId) => `${tmdbType}-${tmdbId}`;

const upcomingRequestKey = ({ type, scope, period, region }) =>
  `${type}_${scope}_${period}_${region}`;

export const InterestedProvider = ({ children }) => {
  const { userLocation } = useLocationContext();
  const region = userLocation.countryCode || "IN";
  const [interestMap, setInterestMap] = useState({});
  const [interestCountMap, setInterestCountMap] = useState({});
  const [interestLoadingMap, setInterestLoadingMap] = useState({});
  const [upcomingMap, setUpcomingMap] = useState({});
  const [upcomingLoadingMap, setUpcomingLoadingMap] = useState({});
  const [upcomingErrorMap, setUpcomingErrorMap] = useState({});
  const upcomingRequestRef = useRef({});

  const fetchInterestCounts = useCallback(
    async (items, signal) => {
      const uniqueItems = [];
      const seen = new Set();

      for (const item of items || []) {
        const tmdbId = Number(item?.tmdbId);
        const tmdbType = item?.tmdbType;
        if (!Number.isFinite(tmdbId) || !["movie", "tv"].includes(tmdbType)) {
          continue;
        }

        const key = `${tmdbType}-${tmdbId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        uniqueItems.push({ tmdbType, tmdbId });
      }

      if (!uniqueItems.length) return;

      try {
        const { data } = await API.post(
          "/interested/counts",
          { items: uniqueItems, region },
          { signal },
        );

        setInterestCountMap((current) => ({
          ...current,
          ...Object.fromEntries(
            Object.entries(data || {}).map(([key, count]) => [
              key,
              Number(count) || 0,
            ]),
          ),
        }));
      } catch (error) {
        if (!signal?.aborted) {
          console.error("Failed to load interested counts:", error.message);
        }
      }
    },
    [region],
  );

  const fetchInterestStatus = useCallback(
    async (tmdbType, tmdbId, signal) => {
      const key = interestKey(tmdbType, tmdbId);
      setInterestLoadingMap((current) => ({ ...current, [key]: true }));

      try {
        const { data } = await API.get(`/interested/${tmdbType}/${tmdbId}`, {
          params: { region },
          signal,
        });
        const interested = Boolean(data.interested);
        setInterestMap((current) => ({ ...current, [key]: interested }));
        setInterestCountMap((current) => ({
          ...current,
          [key]: Number(data.count) || 0,
        }));
        return interested;
      } finally {
        setInterestLoadingMap((current) => ({ ...current, [key]: false }));
      }
    },
    [region],
  );

  const toggleInterest = useCallback(
    async ({ tmdbType, tmdbId, mediaType, title, posterPath, releaseDate }) => {
      const key = interestKey(tmdbType, tmdbId);
      const next = !Boolean(interestMap[key]);
      setInterestLoadingMap((current) => ({ ...current, [key]: true }));
      setInterestMap((current) => ({ ...current, [key]: next }));

      try {
        const url = `/interested/${tmdbType}/${tmdbId}`;
        const { data } = next
          ? await API.put(url, {
              mediaType,
              title,
              posterPath,
              releaseDate,
              region,
            })
          : await API.delete(url);

        const interested = Boolean(data.interested);
        setInterestMap((current) => ({ ...current, [key]: interested }));
        // Ask the server, so the count is right for the selected country.
        const status = await API.get(url, { params: { region } });
        setInterestCountMap((current) => ({
          ...current,
          [key]: Number(status.data.count) || 0,
        }));
        return interested;
      } catch (error) {
        setInterestMap((current) => ({
          ...current,
          [key]: !next,
        }));
        throw error;
      } finally {
        setInterestLoadingMap((current) => ({ ...current, [key]: false }));
      }
    },
    [interestMap, region],
  );

  const fetchUpcoming = useCallback(
    async ({ type, scope = "global", period = "all" }, signal) => {
      const requestKey = upcomingRequestKey({
        type,
        scope,
        period,
        region,
      });
      const requestId = (upcomingRequestRef.current[requestKey] || 0) + 1;
      upcomingRequestRef.current[requestKey] = requestId;

      setUpcomingLoadingMap((current) => ({
        ...current,
        [requestKey]: true,
      }));
      setUpcomingErrorMap((current) => ({
        ...current,
        [requestKey]: null,
      }));

      try {
        const [ranked, upcoming] = await Promise.allSettled([
          API.get("/interested/upcoming", {
            params: { type, scope, period, region },
            signal,
          }),
          API.get("/media/home-sections", {
            params: {
              section: "upcoming",
              type,
              region,
              period,
              scope: type === "anime" ? "global" : scope,
            },
            signal,
          }),
        ]);

        if (signal?.aborted) return [];
        if (upcomingRequestRef.current[requestKey] !== requestId) return [];

        const top =
          ranked.status === "fulfilled" ? ranked.value.data || [] : [];
        const rest =
          upcoming.status === "fulfilled" ? upcoming.value.data || [] : [];
        const seen = new Set(
          top.map((row) => keyOfRow(row.tmdbType, row.tmdbId)),
        );

        const rankedCards = top.map((row) => ({
          id: row.tmdbId,
          media_type: row.mediaType,
          title: row.title,
          poster_path: row.posterPath,
          release_date: row.releaseDate,
          first_air_date: row.tmdbType === "tv" ? row.releaseDate : undefined,
          becauseOf: `${row.count} interested`,
        }));

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayText = today.toISOString().split("T")[0];
        const periodDays = { week: 7, month: 30, year: 365 };
        const endDate = periodDays[period]
          ? new Date(today.getTime() + periodDays[period] * 86400000)
              .toISOString()
              .split("T")[0]
          : null;

        const restCards = rest.filter((item) => {
          const tmdbType = item.media_type === "movie" ? "movie" : "tv";
          if (seen.has(keyOfRow(tmdbType, item.id))) return false;

          if (!endDate) {
            return true;
          }

          const releaseDate =
            item.next_episode_date ||
            item.release_date ||
            item.first_air_date ||
            "";
          return releaseDate > todayText && releaseDate <= endDate;
        });

        const items = [...rankedCards, ...restCards];
        setUpcomingMap((current) => ({
          ...current,
          [requestKey]: items,
        }));

        if (ranked.status === "rejected" && upcoming.status === "rejected") {
          throw ranked.reason;
        }

        return items;
      } catch (error) {
        if (!signal?.aborted) {
          setUpcomingErrorMap((current) => ({
            ...current,
            [requestKey]:
              error.response?.data?.message || "Could not load upcoming media.",
          }));
        }
        return [];
      } finally {
        if (!signal?.aborted) {
          setUpcomingLoadingMap((current) => ({
            ...current,
            [requestKey]: false,
          }));
        }
      }
    },
    [region],
  );

  return (
    <InterestedContext.Provider
      value={{
        interestMap,
        interestCountMap,
        interestLoadingMap,
        upcomingMap,
        upcomingLoadingMap,
        upcomingErrorMap,
        fetchInterestStatus,
        fetchInterestCounts,
        toggleInterest,
        fetchUpcoming,
      }}
    >
      {children}
    </InterestedContext.Provider>
  );
};

export const useInterested = () => {
  const context = useContext(InterestedContext);
  if (!context) {
    throw new Error("useInterested must be used within an InterestedProvider");
  }
  return context;
};
