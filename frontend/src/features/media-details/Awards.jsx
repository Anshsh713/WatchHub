import { useEffect, useState } from "react";
import { Trophy, Award } from "lucide-react";
import API from "../../services/axiosApi";
import "./awards.css";

const isOscar = (award) => award.name.startsWith("Academy Award");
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
  const [tab, setTab] = useState("wins");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let active = true;
    setTab("wins");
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

  const active = tab === "wins" && wins.length ? "wins" : "nominations";
  const list = active === "wins" ? wins : nominations;
  const oscars = wins.filter(isOscar).length;
  const stats = [
    oscars > 0 && { label: "Oscars", value: oscars, gold: true },
    { label: "Wins", value: wins.length },
    { label: "Nominations", value: nominations.length },
  ].filter(Boolean);

  return (
    <section className="awards" id="awards">
      <header className="awards-header">
        <h3>
          <Trophy size={20} /> Awards
        </h3>
        <div className="awards-stats">
          {stats.map((s) => (
            <div key={s.label} className={s.gold ? "awards-stat gold" : "awards-stat"}>
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </header>

      <div className="awards-tabs">
        {[["wins", "Won", wins], ["nominations", "Nominated", nominations]].map(
          ([id, label, items]) =>
            items.length > 0 && (
              <button
                key={id}
                type="button"
                className={active === id ? "active" : ""}
                aria-pressed={active === id}
                onClick={() => {
                  setTab(id);
                  setShowAll(false);
                }}
              >
                {label}
              </button>
            ),
        )}
      </div>

      <ul className="awards-grid">
        {(showAll ? list : list.slice(0, 6)).map((a, i) => (
          <li key={`${a.name}-${a.year}-${i}`} className={isOscar(a) ? "gold" : ""}>
            <Award size={18} />
            <div>
              <p>{a.name}</p>
              {a.year && <span>{a.year}</span>}
            </div>
          </li>
        ))}
      </ul>

      <footer className="awards-footer">
        {list.length > 6 && (
          <button type="button" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show less" : `Show all ${list.length}`}
          </button>
        )}
        <small>Source: Wikidata. The list may be incomplete.</small>
      </footer>
    </section>
  );
}
