import React from "react";
import { motion as Motion } from "framer-motion";
import {
  LayoutGrid,
  Clock,
  PlayCircle,
  CheckCircle2,
  PauseCircle,
  XCircle,
} from "lucide-react";

const STATUS_CONFIG = [
  {
    id: "all",
    label: "All Items",
    Icon: LayoutGrid,
    color: "#ff3b4a",
  },
  {
    id: "want_to_watch",
    label: "Want to Watch",
    Icon: Clock,
    color: "#38bdf8",
  },
  {
    id: "watching",
    label: "Watching",
    Icon: PlayCircle,
    color: "#fbbf24",
  },
  {
    id: "completed",
    label: "Completed",
    Icon: CheckCircle2,
    color: "#34d399",
  },
  {
    id: "on_hold",
    label: "On Hold",
    Icon: PauseCircle,
    color: "#a78bfa",
  },
  {
    id: "dropped",
    label: "Dropped",
    Icon: XCircle,
    color: "#fb7185",
  },
];

export default function WatchListStats({
  activeStatus = "all",
  onSelectStatus,
}) {
  return (
    <div
      className="watchlist-stats-bar"
      role="group"
      aria-label="Filter by status"
    >
      {STATUS_CONFIG.map(({ id, label, Icon, color }) => {
        const isActive = activeStatus === id;

        return (
          <Motion.button
            key={id}
            type="button"
            className={`watchlist-stat-pill ${isActive ? "active" : ""}`}
            onClick={() => onSelectStatus(id)}
            aria-pressed={isActive}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            style={{ "--status-color": color }}
          >
            {isActive && (
              <Motion.span
                className="watchlist-status-highlight"
                layoutId="watchlist-status-highlight"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}

            <span className="stat-icon">
              <Icon size={18} strokeWidth={2.4} />
            </span>
            <span className="stat-title">{label}</span>
          </Motion.button>
        );
      })}
    </div>
  );
}
