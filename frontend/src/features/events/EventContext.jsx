import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
} from "react";
import API from "../../Services/Axios_api";

const EventContext = createContext();

export const EventProvider = ({ children }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  const fetchEvents = useCallback(
    async ({ category = "all", search = "", page = 1, country = "" } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await API.get("/events", {
          params: { category, search, page, country },
        });
        const list = data.events || [];
        setEvents(list);
        setHasMore(
          typeof data.hasMore === "boolean" ? data.hasMore : list.length >= 20,
        );
        return { events: list, hasMore: data.hasMore };
      } catch (err) {
        setEvents([]);
        setHasMore(false);
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const value = useMemo(
    () => ({ events, loading, error, hasMore, fetchEvents }),
    [events, loading, error, hasMore, fetchEvents],
  );

  return (
    <EventContext.Provider value={value}>{children}</EventContext.Provider>
  );
};

export const useEvent = () => {
  const context = useContext(EventContext);
  if (!context) {
    throw new Error("useEvent must be used within an EventProvider");
  }
  return context;
};
