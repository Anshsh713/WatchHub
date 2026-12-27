import React, { useEffect, useState } from "react";
import API from "../../services/axiosApi";
import { useLocationContext } from "../../context/LocationContext";
import ScopedMediaRow from "./ScopedMediaRow";

export default function OttRows({ type }) {
  const { userLocation } = useLocationContext();
  const region = userLocation.countryCode || "IN";
  const [platforms, setPlatforms] = useState([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setPlatforms([]);
    setFailed(false);

    API.get("/media/ott-providers", {
      params: { region },
      signal: controller.signal,
    })
      .then((res) => setPlatforms(res.data || []))
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") {
          console.error("OTT platforms:", err);
          setFailed(true);
        }
      });

    return () => controller.abort();
  }, [region, attempt]);

  if (failed) {
    return (
      <div className="scope-empty">
        <span>Couldn’t load streaming platforms.</span>{" "}
        <button
          type="button"
          className="retry-btn"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Retry
        </button>
      </div>
    );
  }

  return platforms.map((platform) => (
    <ScopedMediaRow
      key={platform.ids}
      section={`ott-${platform.ids}`}
      globalOtt={platform.global}
      title={`Don't Miss These on ${platform.name}`}
      icon={
        <img
          src={`https://image.tmdb.org/t/p/w92${platform.logo}`}
          alt=""
          width={32}
          height={32}
          style={{ borderRadius: 8 }}
        />
      }
      type={type}
    />
  ));
}
