import React, { useState, useEffect } from "react";
import { X, Plus, Sparkles, Layers, Building, Key } from "lucide-react";
import { useFranchise } from "../../../Context/FranchiseContext";

const INITIAL_FORM_STATE = {
  name: "",
  slug: "",
  description: "",
  logo: "",
  banner: "",
  sourceType: "collection",
  tmdbCollectionId: "",
  tmdbCollectionIds: "",
  tmdbCompanyId: "",
  tmdbKeywordIds: "",
  tmdbMovieIds: "",
  tmdbTvIds: "",
  excludeIds: "",
  keywords: "",
  slugEdited: false,
};

export default function CreateFranchiseModal({ isOpen, onClose }) {
  const { createFranchise } = useFranchise();
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleClose = () => {
    setFormData(INITIAL_FORM_STATE);
    setError(null);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      // Auto generate slug when name changes if user hasn't custom edited slug
      if (name === "name" && !prev.slugEdited) {
        updated.slug = value
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
      }
      if (name === "slug") {
        updated.slugEdited = true;
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload = {
        name: formData.name,
        slug: formData.slug || formData.name.toLowerCase().replace(/\s+/g, "-"),
        description: formData.description,
        logo: formData.logo,
        banner: formData.banner,
        sourceType: formData.sourceType,
      };

      if (formData.sourceType === "collection") {
        payload.tmdbCollectionId = Number(formData.tmdbCollectionId);
      } else if (formData.sourceType === "company") {
        payload.tmdbCompanyId = Number(formData.tmdbCompanyId);
      } else if (formData.sourceType === "keyword") {
        payload.tmdbKeywordIds = formData.tmdbKeywordIds
          .split(",")
          .map((id) => Number(id.trim()))
          .filter((id) => Number.isFinite(id));
      } else if (formData.sourceType === "curated") {
        const toNumbers = (value) =>
          value
            .split(",")
            .map((id) => Number(id.trim()))
            .filter((id) => Number.isFinite(id));
        payload.tmdbCollectionIds = toNumbers(formData.tmdbCollectionIds);
        payload.tmdbKeywordIds = toNumbers(formData.tmdbKeywordIds);
        payload.tmdbMovieIds = toNumbers(formData.tmdbMovieIds);
        payload.tmdbTvIds = toNumbers(formData.tmdbTvIds);
        payload.excludeIds = formData.excludeIds
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean);
      }

      await createFranchise(payload);
      setLoading(false);
      handleClose();
    } catch (err) {
      setError(err.message || "Failed to create franchise");
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-content glass-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title flex items-center gap-sm">
            <Plus className="accent-icon" />
            <h3>Create New Franchise</h3>
          </div>
          <button className="close-btn" onClick={handleClose}>
            <X size={20} />
          </button>
        </div>
        {error && <div className="modal-error">{error}</div>}

        <form onSubmit={handleSubmit} className="franchise-form">
          <div className="form-group">
            <label>Franchise Name *</label>
            <input
              type="text"
              name="name"
              required
              placeholder="e.g. Marvel Cinematic Universe"
              value={formData.name}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Slug (URL key) *</label>
            <input
              type="text"
              name="slug"
              required
              placeholder="e.g. marvel-cinematic-universe"
              value={formData.slug}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              rows={3}
              placeholder="Brief overview of the franchise..."
              value={formData.description}
              onChange={handleChange}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Logo Image URL</label>
              <input
                type="text"
                name="logo"
                placeholder="https://..."
                value={formData.logo}
                onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label>Banner Image URL</label>
              <input
                type="text"
                name="banner"
                placeholder="https://..."
                value={formData.banner}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Source Type *</label>
            <div className="source-type-selector flex gap-md">
              <label
                className={`type-card ${formData.sourceType === "collection" ? "active" : ""}`}
              >
                <input
                  type="radio"
                  name="sourceType"
                  value="collection"
                  checked={formData.sourceType === "collection"}
                  onChange={handleChange}
                />
                <Layers size={18} />
                <span>TMDB Collection</span>
              </label>

              <label
                className={`type-card ${formData.sourceType === "company" ? "active" : ""}`}
              >
                <input
                  type="radio"
                  name="sourceType"
                  value="company"
                  checked={formData.sourceType === "company"}
                  onChange={handleChange}
                />
                <Building size={18} />
                <span>Studio / Company</span>
              </label>

              <label
                className={`type-card ${formData.sourceType === "keyword" ? "active" : ""}`}
              >
                <input
                  type="radio"
                  name="sourceType"
                  value="keyword"
                  checked={formData.sourceType === "keyword"}
                  onChange={handleChange}
                />
                <Key size={18} />
                <span>TMDB Keywords</span>
              </label>

              <label
                className={`type-card ${formData.sourceType === "curated" ? "active" : ""}`}
              >
                <input
                  type="radio"
                  name="sourceType"
                  value="curated"
                  checked={formData.sourceType === "curated"}
                  onChange={handleChange}
                />
                <Sparkles size={18} />
                <span>Curated IDs</span>
              </label>
            </div>
          </div>

          {formData.sourceType === "collection" && (
            <div className="form-group">
              <label>TMDB Collection ID *</label>
              <input
                type="number"
                name="tmdbCollectionId"
                required
                placeholder="e.g. 86311 (The Avengers Collection)"
                value={formData.tmdbCollectionId}
                onChange={handleChange}
              />
            </div>
          )}

          {formData.sourceType === "company" && (
            <div className="form-group">
              <label>TMDB Company ID *</label>
              <input
                type="number"
                name="tmdbCompanyId"
                required
                placeholder="e.g. 10342 (Studio Ghibli)"
                value={formData.tmdbCompanyId}
                onChange={handleChange}
              />
            </div>
          )}

          {formData.sourceType === "keyword" && (
            <div className="form-group">
              <label>TMDB Keyword IDs (comma separated) *</label>
              <input
                type="text"
                name="tmdbKeywordIds"
                required
                placeholder="e.g. 180547"
                value={formData.tmdbKeywordIds}
                onChange={handleChange}
              />
            </div>
          )}

          {formData.sourceType === "curated" && (
            <>
              <div className="form-row">
                <div className="form-group">
                  <label>Collection IDs</label>
                  <input type="text" name="tmdbCollectionIds" placeholder="556, 531241" value={formData.tmdbCollectionIds} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label>Keyword IDs</label>
                  <input type="text" name="tmdbKeywordIds" placeholder="180547" value={formData.tmdbKeywordIds} onChange={handleChange} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Movie IDs</label>
                  <input type="text" name="tmdbMovieIds" placeholder="330459, 348350" value={formData.tmdbMovieIds} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label>TV IDs</label>
                  <input type="text" name="tmdbTvIds" placeholder="82856, 83867" value={formData.tmdbTvIds} onChange={handleChange} />
                </div>
              </div>
              <div className="form-group">
                <label>Excluded IDs</label>
                <input type="text" name="excludeIds" placeholder="movie-123, tv-456" value={formData.excludeIds} onChange={handleChange} />
              </div>
            </>
          )}

          <div className="modal-actions flex justify-end gap-md">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Creating..." : "Create Franchise"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
