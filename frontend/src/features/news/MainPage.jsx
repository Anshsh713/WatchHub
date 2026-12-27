import React, { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import News_Page from "./NewsPage";
import {
  Globe,
  Film,
  Tv,
  Sparkles,
  Gamepad,
  Search,
  Calendar,
  Clock,
  MapPin,
  Flame,
} from "lucide-react";
import "./mainNews.css";
import "../home/home.css";
import EventsPage from "../../Components/News/Events_page.jsx";
import { motion, AnimatePresence } from "framer-motion";

export default function Main_Page() {
  const { status: authStatus, user } = useSelector((state) => state.auth || {});
  const isLoggedIn = Boolean(
    authStatus || user || localStorage.getItem("token"),
  );
  const [mode, setMode] = useState("News");
  const [category, setCategory] = useState(() =>
    isLoggedIn ? "foryou" : "all",
  );
  const userPickedCategoryRef = useRef(false);
  const [searchVal, setSearchVal] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");

  useEffect(() => {
    if (!userPickedCategoryRef.current) {
      setCategory(isLoggedIn ? "foryou" : "all");
    }
  }, [isLoggedIn]);

  // Simple debounce for search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearchDebounced(searchVal);
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [searchVal]);

  const categories = [
    { id: "foryou", label: "For You", icon: Sparkles },
    { id: "all", label: "All News", icon: Globe },
    { id: "movie", label: "Movies", icon: Film },
    { id: "show", label: "TV Shows", icon: Tv },
    { id: "anime", label: "Anime", icon: Flame },
    { id: "game", label: "Gaming", icon: Gamepad },
  ];

  return (
    <div className="main-page">
      <div className="insider-controls">
        <div className="mode-toggle">
          <button
            className={mode === "News" ? "active" : ""}
            onClick={() => setMode("News")}
          >
            <Clock size={18} />
            Latest Scoop
          </button>

          <button
            className={mode === "Events" ? "active" : ""}
            onClick={() => setMode("Events")}
          >
            <Calendar size={18} />
            Major Events
          </button>
        </div>

        {mode === "News" && (
          <div className="search-bar-container">
            <Search className="search-icon" size={18} />
            <input
              type="text"
              placeholder="Search news articles..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="news-search-input"
            />
            {searchVal && (
              <button className="clear-search" onClick={() => setSearchVal("")}>
                &times;
              </button>
            )}
          </div>
        )}
      </div>
      {mode === "News" && (
        <div className="category-filter-bar">
          {categories.map((cat) => {
            const Icon = cat.icon;

            return (
              <motion.button
                key={cat.id}
                className={`category-pill ${
                  category === cat.id ? "active" : ""
                }`}
                onClick={() => {
                  userPickedCategoryRef.current = true;
                  setCategory(cat.id);
                }}
                aria-pressed={category === cat.id}
                whileTap={{ scale: 0.98 }}
              >
                {category === cat.id && (
                  <motion.span
                    className={`category-pill-highlight ${cat.id}`}
                    layoutId="insider-category-highlight"
                    transition={{
                      type: "spring",
                      stiffness: 400,
                      damping: 30,
                    }}
                  />
                )}
                <Icon size={16} />
                <span>{cat.label}</span>
              </motion.button>
            );
          })}
        </div>
      )}

      <div className="content-container">
        {mode === "News" ? (
          <News_Page category={category} searchQuery={searchDebounced} />
        ) : (
          <EventsPage />
        )}
      </div>
    </div>
  );
}
