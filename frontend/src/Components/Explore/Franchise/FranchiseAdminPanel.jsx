import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ChevronLeft,
  Sparkles,
  Check,
  X,
  AlertTriangle,
  RefreshCw,
  Plus,
  Layers,
  Key,
  Building,
} from "lucide-react";
import { useFranchise } from "../../../Context/FranchiseContext";
import "./Franchise.css";

export default function FranchiseAdminPanel() {
  const navigate = useNavigate();
  const {
    buildFranchiseDraft,
    saveBuiltFranchise,
    scanFranchiseReleases,
    fetchSuggestionsSummary,
    fetchFranchiseSuggestions,
    approveFranchiseSuggestion,
    ignoreFranchiseSuggestion,
    fetchFranchiseHealth,
  } = useFranchise();

  const [activeSection, setActiveSection] = useState("builder"); // 'builder' | 'suggestions' | 'health'

  // Builder state
  const [nameInput, setNameInput] = useState("");
  const [extraTermsInput, setExtraTermsInput] = useState("");
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(null);
  const [slugInput, setSlugInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [selectedCollections, setSelectedCollections] = useState([]);
  const [selectedKeywords, setSelectedKeywords] = useState([]);
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [checkedPreviewKeys, setCheckedPreviewKeys] = useState({});
  const [includePatterns, setIncludePatterns] = useState("");
  const [excludePatterns, setExcludePatterns] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  // Suggestions state
  const [summary, setSummary] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [scanningSlug, setScanningSlug] = useState("");

  // Health state
  const [healthData, setHealthData] = useState({ count: 0, franchises: [] });
  const [checkingHealth, setCheckingHealth] = useState(false);

  const loadSummary = async () => {
    try {
      const list = await fetchSuggestionsSummary();
      setSummary(list);
    } catch (err) {
      console.error("Failed to load suggestions summary:", err);
    }
  };

  const loadHealth = async (run = false) => {
    try {
      setCheckingHealth(true);
      const data = await fetchFranchiseHealth(run);
      setHealthData(data || { count: 0, franchises: [] });
    } catch (err) {
      console.error("Failed to load health:", err);
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    loadSummary();
    loadHealth(false);
  }, []);

  const handleBuildDraft = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    try {
      setBuilding(true);
      setStatusMessage("");
      const extraTerms = extraTermsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await buildFranchiseDraft({ name: nameInput.trim(), extraTerms });
      setDraft(res);
      setSlugInput(res.suggestedSlug || "");
      setDescInput("");
      setSelectedCollections((res.candidateCollections || []).map((c) => c.id));
      setSelectedKeywords(
        (res.candidateKeywords || [])
          .filter((k) => k.seedFrequency >= 0.4)
          .map((k) => k.id),
      );
      setSelectedCompanies([]);
      const initialChecked = {};
      for (const item of res.previewItems || []) {
        const key = `${item.mediaType}-${item.id}`;
        initialChecked[key] = item.confidence !== "low";
      }
      setCheckedPreviewKeys(initialChecked);
    } catch (err) {
      setStatusMessage(err.response?.data?.message || err.message || "Failed to build draft");
    } finally {
      setBuilding(false);
    }
  };

  const toggleId = (list, setList, id) => {
    setList((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSaveBuilt = async () => {
    if (!draft) return;
    try {
      setSaving(true);
      setStatusMessage("");
      const excludeIds = [];
      const tmdbMovieIds = [];
      const tmdbTvIds = [];

      for (const item of draft.previewItems || []) {
        const key = `${item.mediaType}-${item.id}`;
        const isChecked = Boolean(checkedPreviewKeys[key]);
        if (!isChecked) {
          excludeIds.push(key);
        } else if (item.source === "text_search") {
          if (item.mediaType === "movie") tmdbMovieIds.push(item.id);
          else tmdbTvIds.push(item.id);
        }
      }

      const saved = await saveBuiltFranchise({
        name: nameInput.trim() || draft.suggestedName,
        slug: slugInput.trim() || draft.suggestedSlug,
        description: descInput.trim(),
        sourceType: "curated",
        tmdbCollectionIds: selectedCollections,
        tmdbKeywordIds: selectedKeywords,
        tmdbCompanyIds: selectedCompanies,
        tmdbMovieIds,
        tmdbTvIds,
        excludeIds,
        includeTitlePatterns: includePatterns
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        excludeTitlePatterns: excludePatterns
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });

      setStatusMessage(`Saved franchise "${saved.name}" (${saved.slug})!`);
      setDraft(null);
      setNameInput("");
      setExtraTermsInput("");
      loadSummary();
    } catch (err) {
      setStatusMessage(err.response?.data?.message || err.message || "Failed to save franchise");
    } finally {
      setSaving(false);
    }
  };

  const openSuggestionsFor = async (slug) => {
    setSelectedSlug(slug);
    try {
      const data = await fetchFranchiseSuggestions(slug);
      setSuggestions(data?.pendingSuggestions || []);
    } catch (err) {
      console.error("Failed to fetch suggestions:", err);
    }
  };

  const handleScan = async (slug) => {
    try {
      setScanningSlug(slug);
      const data = await scanFranchiseReleases(slug);
      if (selectedSlug === slug) {
        setSuggestions(data?.pendingSuggestions || []);
      }
      await loadSummary();
    } catch (err) {
      console.error("Scan failed:", err);
    } finally {
      setScanningSlug("");
    }
  };

  const handleApprove = async (mediaType, tmdbId) => {
    const res = await approveFranchiseSuggestion(selectedSlug, mediaType, tmdbId);
    setSuggestions(res?.pendingSuggestions || []);
    await loadSummary();
  };

  const handleIgnore = async (mediaType, tmdbId) => {
    const res = await ignoreFranchiseSuggestion(selectedSlug, mediaType, tmdbId);
    setSuggestions(res?.pendingSuggestions || []);
    await loadSummary();
  };

  const totalPending = summary.reduce((acc, s) => acc + (s.pendingCount || 0), 0);

  return (
    <div className="FranchiseSection franchise-admin-section">
      <div className="franchise-admin-shell">
      <div className="franchise-hero franchise-admin-header">
        <div className="explore-header franchise-admin-back" onClick={() => navigate("/explore/franchise")}>
          <ChevronLeft size={26} />
          <div>
            <span className="admin-eyebrow">WatchHub Management</span>
            <h2>Franchise Admin Console</h2>
          </div>
        </div>
        <div className="franchise-admin-tabs">
          <button
            className={`franchise-admin-tab ${activeSection === "builder" ? "active" : ""}`}
            onClick={() => setActiveSection("builder")}
          >
            <Plus size={16} /> Add Franchise
          </button>
          <button
            className={`franchise-admin-tab ${activeSection === "suggestions" ? "active" : ""}`}
            onClick={() => setActiveSection("suggestions")}
          >
            <Sparkles size={16} /> Franchise Suggestions ({totalPending})
          </button>
          <button
            className={`franchise-admin-tab ${activeSection === "health" ? "active" : ""}`}
            onClick={() => setActiveSection("health")}
          >
            <AlertTriangle size={16} /> Health ({healthData.count || 0})
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="admin-status-message">
          {statusMessage}
        </div>
      )}

      {activeSection === "builder" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <form onSubmit={handleBuildDraft} className="flex flex-col gap-md">
            <div className="flex gap-md" style={{ flexWrap: "wrap" }}>
              <input
                type="text"
                placeholder="Franchise name (e.g. John Wick)"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                style={{ flex: 2, minWidth: "240px", padding: "10px 14px", borderRadius: "8px", background: "#18181b", color: "#fff", border: "1px solid #333" }}
              />
              <input
                type="text"
                placeholder="Extra search terms, comma-separated (optional)"
                value={extraTermsInput}
                onChange={(e) => setExtraTermsInput(e.target.value)}
                style={{ flex: 2, minWidth: "240px", padding: "10px 14px", borderRadius: "8px", background: "#18181b", color: "#fff", border: "1px solid #333" }}
              />
              <button type="submit" className="btn-primary" disabled={building}>
                {building ? "Building Draft..." : "Build Draft from TMDB"}
              </button>
            </div>
          </form>

          {draft && (
            <div style={{ marginTop: "24px" }}>
              {draft.warnings?.length > 0 && (
                <div style={{ color: "#facc15", marginBottom: "12px" }}>
                  Warnings: {draft.warnings.join(" | ")}
                </div>
              )}

              <div className="flex gap-md" style={{ flexWrap: "wrap", marginBottom: "16px" }}>
                <input
                  type="text"
                  placeholder="Slug"
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  style={{ flex: 1, minWidth: "200px", padding: "8px 12px", borderRadius: "8px", background: "#18181b", color: "#fff", border: "1px solid #333" }}
                />
                <input
                  type="text"
                  placeholder="Description"
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  style={{ flex: 2, minWidth: "280px", padding: "8px 12px", borderRadius: "8px", background: "#18181b", color: "#fff", border: "1px solid #333" }}
                />
              </div>

              <div className="flex gap-md" style={{ flexWrap: "wrap", marginBottom: "16px" }}>
                <input
                  type="text"
                  placeholder="Include title regexes (comma-separated)"
                  value={includePatterns}
                  onChange={(e) => setIncludePatterns(e.target.value)}
                  style={{ flex: 1, minWidth: "240px", padding: "8px 12px", borderRadius: "8px", background: "#18181b", color: "#fff", border: "1px solid #333" }}
                />
                <input
                  type="text"
                  placeholder="Exclude title regexes (comma-separated)"
                  value={excludePatterns}
                  onChange={(e) => setExcludePatterns(e.target.value)}
                  style={{ flex: 1, minWidth: "240px", padding: "8px 12px", borderRadius: "8px", background: "#18181b", color: "#fff", border: "1px solid #333" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px", marginBottom: "20px" }}>
                <div>
                  <h4><Layers size={14} /> Collections ({draft.candidateCollections?.length || 0})</h4>
                  {(draft.candidateCollections || []).map((c) => (
                    <label key={c.id} style={{ display: "block", marginTop: "6px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={selectedCollections.includes(c.id)}
                        onChange={() => toggleId(selectedCollections, setSelectedCollections, c.id)}
                      />{" "}
                      {c.name} ({c.parts} parts)
                    </label>
                  ))}
                </div>

                <div>
                  <h4><Key size={14} /> Keywords ({draft.candidateKeywords?.length || 0})</h4>
                  {(draft.candidateKeywords || []).map((k) => (
                    <label key={k.id} style={{ display: "block", marginTop: "6px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={selectedKeywords.includes(k.id)}
                        onChange={() => toggleId(selectedKeywords, setSelectedKeywords, k.id)}
                      />{" "}
                      {k.name} {k.seedFrequency > 0 ? `(${Math.round(k.seedFrequency * 100)}%)` : ""}
                    </label>
                  ))}
                </div>

                <div>
                  <h4><Building size={14} /> Companies ({draft.candidateCompanies?.length || 0})</h4>
                  {(draft.candidateCompanies || []).map((co) => (
                    <label key={co.id} style={{ display: "block", marginTop: "6px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={selectedCompanies.includes(co.id)}
                        onChange={() => toggleId(selectedCompanies, setSelectedCompanies, co.id)}
                      />{" "}
                      {co.name}
                    </label>
                  ))}
                </div>
              </div>

              {["high", "medium", "low"].map((conf) => {
                const group = (draft.previewItems || []).filter((i) => i.confidence === conf);
                if (group.length === 0) return null;
                return (
                  <div key={conf} style={{ marginBottom: "16px" }}>
                    <h4 style={{ textTransform: "capitalize" }}>
                      {conf} Confidence ({group.length})
                    </h4>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "8px", marginTop: "8px" }}>
                      {group.map((item) => {
                        const key = `${item.mediaType}-${item.id}`;
                        return (
                          <label
                            key={key}
                            style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 10px", background: "#18181b", borderRadius: "6px", cursor: "pointer" }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(checkedPreviewKeys[key])}
                              onChange={(e) =>
                                setCheckedPreviewKeys((prev) => ({
                                  ...prev,
                                  [key]: e.target.checked,
                                }))
                              }
                            />
                            <span>
                              [{item.mediaType}] {item.title} {item.year ? `(${item.year})` : ""}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <button className="btn-primary" onClick={handleSaveBuilt} disabled={saving}>
                {saving ? "Saving..." : "Save Franchise"}
              </button>
            </div>
          )}
        </div>
      )}

      {activeSection === "suggestions" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px" }}>
            {summary.map((f) => (
              <div
                key={f.slug}
                style={{ padding: "12px", background: "#18181b", borderRadius: "8px", border: selectedSlug === f.slug ? "1px solid #e50914" : "1px solid #27272a" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{f.name}</strong>
                  <span style={{ background: f.pendingCount > 0 ? "#e50914" : "#27272a", color: "#fff", borderRadius: "999px", padding: "2px 8px", fontSize: "0.75rem" }}>
                    {f.pendingCount} pending
                  </span>
                </div>
                <div className="flex gap-sm" style={{ marginTop: "10px" }}>
                  <button className="tab-btn" onClick={() => openSuggestionsFor(f.slug)}>
                    Review
                  </button>
                  <button
                    className="tab-btn"
                    onClick={() => handleScan(f.slug)}
                    disabled={scanningSlug === f.slug}
                  >
                    <RefreshCw size={13} /> {scanningSlug === f.slug ? "Scanning..." : "Scan"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {selectedSlug && (
            <div style={{ marginTop: "20px" }}>
              <h3>Franchise Suggestions for {selectedSlug} ({suggestions.length})</h3>
              {suggestions.length === 0 ? (
                <p style={{ color: "#aaa", marginTop: "8px" }}>No pending franchise suggestions.</p>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px", marginTop: "12px" }}>
                  {suggestions.map((s) => (
                    <div key={`${s.mediaType}-${s.tmdbId}`} style={{ padding: "12px", background: "#18181b", borderRadius: "8px" }}>
                      <div>
                        <strong>{s.title}</strong> ({s.year || "n/a"})
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "#aaa", margin: "4px 0 10px" }}>
                        {s.mediaType} #{s.tmdbId} • {s.source}
                      </div>
                      <div className="flex gap-sm">
                        <button className="btn-primary" onClick={() => handleApprove(s.mediaType, s.tmdbId)}>
                          <Check size={14} /> Approve
                        </button>
                        <button className="tab-btn" onClick={() => handleIgnore(s.mediaType, s.tmdbId)}>
                          <X size={14} /> Ignore
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeSection === "health" && (
        <div className="glass-panel" style={{ padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h3>Franchises with Health Issues ({healthData.count || 0})</h3>
            <button className="btn-primary" onClick={() => loadHealth(true)} disabled={checkingHealth}>
              <RefreshCw size={14} /> {checkingHealth ? "Checking TMDB..." : "Run Health Check"}
            </button>
          </div>
          {(healthData.franchises || []).length === 0 ? (
            <p style={{ color: "#aaa" }}>All checked franchises are healthy.</p>
          ) : (
            (healthData.franchises || []).map((f) => (
              <div key={f.slug} style={{ padding: "12px", background: "#18181b", borderRadius: "8px", marginBottom: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <Link to={`/explore/franchise/${f.slug}`} style={{ color: "#fff", fontWeight: 600 }}>
                    {f.name} ({f.slug})
                  </Link>
                  <span style={{ color: "#f87171" }}>{f.healthIssues.length} issue(s)</span>
                </div>
                <ul style={{ marginTop: "8px", paddingLeft: "18px", color: "#fca5a5" }}>
                  {f.healthIssues.map((iss, idx) => (
                    <li key={idx}>
                      [{iss.type}] ID {iss.id}: {iss.error}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
      </div>
    </div>
  );
}
