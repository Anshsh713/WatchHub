import React, { useEffect, useState } from "react";
import API from "../../Services/Axios_api";
import { useLocationContext } from "../../Context/LocationContext";
import ScopedMediaRow from "./ScopedMediaRow";

export default function OttRows({ type }) {
  const { userLocation } = useLocationContext();
  const region = userLocation.countryCode || "IN";
  const [platforms, setPlatforms] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    setPlatforms([]);

    API.get("/media/ott-providers", {
      params: { region },
      signal: controller.signal,
    })
      .then((res) => setPlatforms(res.data || []))
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") {
          console.error("OTT platforms:", err);
        }
      });

    return () => controller.abort();
  }, [region]);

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
