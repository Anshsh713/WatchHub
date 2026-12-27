import { useEffect, useState } from "react";
import API from "../../services/axiosApi";
import "./awards.css";

const awardsRequests = new Map();

function loadAwards(tmdbId, tmdbType) {
  const key = `${tmdbType}-${tmdbId}`;
  if (!awardsRequests.has(key)) {
    awardsRequests.set(
      key,
      API.get(`/media/${tmdbId}/awards`, { params: { tmdbType } })
        .then((res) => res.data)
        .catch((err) => {
          awardsRequests.delete(key);
          throw err;
        }),
    );
  }
  return awardsRequests.get(key);
}

export function AwardsSummary({ tmdbId, tmdbType }) {
  const key = `${tmdbType}-${tmdbId}`;
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    setResult(null);
    loadAwards(tmdbId, tmdbType)
      .then((data) => active && setResult({ key, ...data }))
      .catch((err) => console.error("Awards:", err));
    return () => {
      active = false;
    };
  }, [tmdbId, tmdbType, key]);

  if (result?.key !== key) return null;
  const { wins = [], nominations = [] } = result;
  if (!wins.length && !nominations.length) return null;

  const oscars = wins.filter((award) => /Academy Award|Oscar/i.test(award.name)).length;

  return (
    <p className="awards-header-summary" aria-label="Award summary">
      {oscars > 0 && (
        <strong>
          {oscars} Oscar{oscars === 1 ? "" : "s"} ·{" "}
        </strong>
      )}
      {wins.length} win{wins.length === 1 ? "" : "s"} · {nominations.length} nomination
      {nominations.length === 1 ? "" : "s"} listed
    </p>
  );
}

export default function Awards({ tmdbId, tmdbType }) {
  const key = `${tmdbType}-${tmdbId}`;
  const [result, setResult] = useState(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let active = true;
    setShowAll(false);
    loadAwards(tmdbId, tmdbType)
      .then((data) => active && setResult({ key, ...data }))
      .catch((err) => console.error("Awards:", err));
    return () => {
      active = false;
    };
  }, [tmdbId, tmdbType, key]);

  // Show nothing when there is no data: it does not mean "no awards".
  if (result?.key !== key) return null;
  const { wins, nominations } = result;
  if (!wins.length && !nominations.length) return null;

  const list = wins.length ? wins : nominations;

  return (
    <section className="section awards-section">
      <h2>Awards</h2>
      <div className="awards-list">
        {(showAll ? list : list.slice(0, 5)).map((a, i) => (
          <div className="award-card" key={i}>
            {!wins.length && "Nominated: "}
            {a.name}
            {a.year && ` (${a.year})`}
          </div>
        ))}
      </div>
      {list.length > 5 && (
        <button type="button" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show less" : `Show all ${list.length}`}
        </button>
      )}
      <small>Source: Wikidata. The list may be incomplete.</small>
    </section>
  );
}
