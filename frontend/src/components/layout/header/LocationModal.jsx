import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  X,
  Compass,
  Check,
  Search,
  Globe,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useLocationContext } from "../../../context/LocationContext";

export default function LocationModal() {
  const {
    userLocation,
    setUserLocation,
    isLocationModalOpen,
    setIsLocationModalOpen,
    detectGpsLocation,
    detectingGps,
    COUNTRIES,
    STATES_BY_COUNTRY,
    POPULAR_LOCATIONS,
  } = useLocationContext();

  const [selectedCountry, setSelectedCountry] = useState(
    userLocation.countryCode || "IN",
  );
  const [selectedState, setSelectedState] = useState(
    userLocation.state || "Maharashtra",
  );
  const [selectedCity, setSelectedCity] = useState(
    userLocation.city || "Mumbai",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [gpsStatus, setGpsStatus] = useState(null);

  if (!isLocationModalOpen) return null;

  const statesMap = STATES_BY_COUNTRY[selectedCountry] || {};
  const stateNames = Object.keys(statesMap);
  const citiesInState = statesMap[selectedState] || [];

  const handleCountryChange = (code) => {
    setSelectedCountry(code);
    const countryObj = COUNTRIES.find((c) => c.code === code);
    const newStates = STATES_BY_COUNTRY[code] || {};
    const firstState = Object.keys(newStates)[0] || "";
    const firstCity = (newStates[firstState] && newStates[firstState][0]) || "";
    setSelectedState(firstState);
    setSelectedCity(firstCity);
  };

  const handleStateChange = (stateName) => {
    setSelectedState(stateName);
    const cities = statesMap[stateName] || [];
    setSelectedCity(cities[0] || "");
  };

  const handleSave = () => {
    const countryObj = COUNTRIES.find((c) => c.code === selectedCountry);
    setUserLocation({
      country: countryObj ? countryObj.name : "India",
      countryCode: selectedCountry,
      state: selectedState,
      city: selectedCity,
    });
    setIsLocationModalOpen(false);
  };

  const handlePopularSelect = (loc) => {
    setUserLocation(loc);
    setIsLocationModalOpen(false);
  };

  const handleGpsClick = async () => {
    setGpsStatus({ type: "loading", message: "Detecting your location (GPS / Network)..." });
    const result = await detectGpsLocation();
    if (result?.success) {
      setGpsStatus({
        type: "success",
        message: `Detected: ${result.location.city}, ${result.location.state} (${result.location.country})`,
      });
      setTimeout(() => {
        setIsLocationModalOpen(false);
        setGpsStatus(null);
      }, 950);
    } else {
      setGpsStatus({
        type: "error",
        message: result?.message || "Could not detect location. Please select manually below.",
      });
    }
  };

  return (
    <AnimatePresence>
      <div
        className="location-modal-overlay"
        onClick={() => setIsLocationModalOpen(false)}
      >
        <motion.div
          className="location-modal-card"
          initial={{ opacity: 0, scale: 0.95, y: -20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -20 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="loc-modal-header">
            <div className="loc-modal-title">
              <span className="loc-modal-icon-badge">
                <MapPin size={20} />
              </span>
              <div>
                <h3>Choose Your Location</h3>
                <p>Select your region to see movies in theatres & showtimes near you</p>
              </div>
            </div>
            <button
              type="button"
              className="loc-modal-close"
              onClick={() => setIsLocationModalOpen(false)}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Quick GPS Button */}
          <div className="loc-modal-gps-wrap">
            <button
              type="button"
              className="loc-gps-btn"
              onClick={handleGpsClick}
              disabled={detectingGps}
            >
              <Compass size={18} className={detectingGps ? "animate-spin" : ""} />
              <span>{detectingGps ? "Detecting Location..." : "Use Current Location (GPS / Network)"}</span>
            </button>

            {gpsStatus && (
              <div className={`loc-gps-status-banner ${gpsStatus.type}`}>
                {gpsStatus.type === "success" && <CheckCircle2 size={16} />}
                {gpsStatus.type === "error" && <AlertCircle size={16} />}
                {gpsStatus.type === "loading" && <Loader2 size={16} className="animate-spin" />}
                <span>{gpsStatus.message}</span>
              </div>
            )}
          </div>

          {/* Popular Cities Grid */}
          <div className="loc-popular-section">
            <span className="loc-section-label">Popular Cities</span>
            <div className="loc-popular-chips">
              {POPULAR_LOCATIONS.map((loc) => {
                const isActive =
                  userLocation.city === loc.city &&
                  userLocation.state === loc.state &&
                  userLocation.countryCode === loc.countryCode;
                return (
                  <button
                    key={`${loc.countryCode}-${loc.city}`}
                    type="button"
                    className={`loc-chip ${isActive ? "active" : ""}`}
                    onClick={() => handlePopularSelect(loc)}
                  >
                    <span>{loc.city}</span>
                    {isActive && <Check size={14} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Select by Country & State */}
          <div className="loc-form-section">
            <span className="loc-section-label">Or Select by Country & State</span>

            <div className="loc-form-row">
              <div className="loc-field">
                <label>
                  <Globe size={14} /> Country
                </label>
                <select
                  value={selectedCountry}
                  onChange={(e) => handleCountryChange(e.target.value)}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="loc-field">
                <label>
                  <Building2 size={14} /> State / Province
                </label>
                <select
                  value={selectedState}
                  onChange={(e) => handleStateChange(e.target.value)}
                >
                  {stateNames.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {citiesInState.length > 0 && (
              <div className="loc-field" style={{ marginTop: 14 }}>
                <label>
                  <MapPin size={14} /> City / Region
                </label>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                >
                  {citiesInState.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="loc-modal-footer">
            <button
              type="button"
              className="loc-cancel-btn"
              onClick={() => setIsLocationModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="loc-apply-btn"
              onClick={handleSave}
            >
              Confirm Location
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
