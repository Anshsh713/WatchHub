import React, { createContext, useContext, useState, useEffect } from "react";

const LocationContext = createContext();

export const COUNTRIES = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "JP", name: "Japan" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
];

export const STATES_BY_COUNTRY = {
  IN: {
    Maharashtra: ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik"],
    "Delhi NCR": ["New Delhi", "Noida", "Gurgaon", "Ghaziabad", "Faridabad"],
    Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi"],
    Telangana: ["Hyderabad", "Warangal", "Nizamabad"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli"],
    Gujarat: ["Ahmedabad", "Surat", "Vadodara", "Rajkot"],
    "West Bengal": ["Kolkata", "Howrah", "Siliguri", "Durgapur"],
    "Uttar Pradesh": ["Lucknow", "Noida", "Kanpur", "Varanasi", "Agra"],
    Kerala: ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur"],
    Rajasthan: ["Jaipur", "Jodhpur", "Udaipur", "Kota"],
    "Punjab & Chandigarh": ["Chandigarh", "Ludhiana", "Amritsar", "Jalandhar"],
    "Madhya Pradesh": ["Indore", "Bhopal", "Gwalior", "Jabalpur"],
    Bihar: ["Patna", "Gaya", "Muzaffarpur"],
    "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur"],
    Goa: ["Panaji", "Margao"],
    Assam: ["Guwahati"],
    Odisha: ["Bhubaneswar", "Cuttack"],
  },
  US: {
    California: ["Los Angeles", "San Francisco", "San Diego", "San Jose"],
    "New York": ["New York City", "Buffalo", "Rochester", "Albany"],
    Texas: ["Houston", "Austin", "Dallas", "San Antonio"],
    Florida: ["Miami", "Orlando", "Tampa", "Jacksonville"],
    Illinois: ["Chicago", "Aurora", "Naperville"],
    Washington: ["Seattle", "Spokane", "Tacoma"],
  },
  GB: {
    England: ["London", "Manchester", "Birmingham", "Liverpool", "Leeds"],
    Scotland: ["Edinburgh", "Glasgow", "Aberdeen"],
    Wales: ["Cardiff", "Swansea"],
  },
  CA: {
    Ontario: ["Toronto", "Ottawa", "Mississauga", "Hamilton"],
    Quebec: ["Montreal", "Quebec City", "Laval"],
    "British Columbia": ["Vancouver", "Victoria", "Surrey"],
  },
  AU: {
    "New South Wales": ["Sydney", "Newcastle", "Wollongong"],
    Victoria: ["Melbourne", "Geelong", "Ballarat"],
    Queensland: ["Brisbane", "Gold Coast", "Cairns"],
  },
  JP: {
    Kanto: ["Tokyo", "Yokohama", "Chiba"],
    Kansai: ["Osaka", "Kyoto", "Kobe"],
  },
  DE: {
    Bavaria: ["Munich", "Nuremberg"],
    Berlin: ["Berlin"],
    Hesse: ["Frankfurt"],
  },
  FR: {
    "Ile-de-France": ["Paris"],
    "Auvergne-Rhone-Alpes": ["Lyon"],
  },
};

export const POPULAR_LOCATIONS = [
  { city: "Mumbai", state: "Maharashtra", countryCode: "IN", country: "India" },
  { city: "New Delhi", state: "Delhi NCR", countryCode: "IN", country: "India" },
  { city: "Bengaluru", state: "Karnataka", countryCode: "IN", country: "India" },
  { city: "Hyderabad", state: "Telangana", countryCode: "IN", country: "India" },
  { city: "Chennai", state: "Tamil Nadu", countryCode: "IN", country: "India" },
  { city: "Kolkata", state: "West Bengal", countryCode: "IN", country: "India" },
  { city: "Pune", state: "Maharashtra", countryCode: "IN", country: "India" },
  { city: "Ahmedabad", state: "Gujarat", countryCode: "IN", country: "India" },
  { city: "New York City", state: "New York", countryCode: "US", country: "United States" },
  { city: "Los Angeles", state: "California", countryCode: "US", country: "United States" },
  { city: "London", state: "England", countryCode: "GB", country: "United Kingdom" },
  { city: "Toronto", state: "Ontario", countryCode: "CA", country: "Canada" },
];

const DEFAULT_LOCATION = {
  country: "India",
  countryCode: "IN",
  state: "Maharashtra",
  city: "Mumbai",
};

export const LocationProvider = ({ children }) => {
  const [userLocation, setUserLocationState] = useState(() => {
    try {
      const saved = localStorage.getItem("watchhub_user_location");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.country && parsed.countryCode) return parsed;
        // Migration if older schema
        return {
          country: "India",
          countryCode: "IN",
          state: parsed.state || "Maharashtra",
          city: parsed.city || "Mumbai",
        };
      }
    } catch (e) {
      console.warn("Failed to load user location from storage:", e);
    }
    return DEFAULT_LOCATION;
  });

  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);

  const updateLocation = (newLoc) => {
    const updated = {
      ...userLocation,
      ...newLoc,
    };
    setUserLocationState(updated);
    try {
      localStorage.setItem("watchhub_user_location", JSON.stringify(updated));
    } catch (e) {
      console.warn("Failed to persist user location:", e);
    }
  };

  const detectGpsLocation = async () => {
    setDetectingGps(true);
    try {
      // 1. Try Browser GPS Geolocation with reverse geocoding
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        const coords = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
            (err) => {
              console.warn("GPS Geolocation error/denied:", err?.message || err);
              resolve(null);
            },
            { timeout: 7000, enableHighAccuracy: true },
          );
        });

        if (coords?.lat && coords?.lon) {
          // Attempt reverse geocoding via BigDataCloud client API
          try {
            const res = await fetch(
              `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.lat}&longitude=${coords.lon}&localityLanguage=en`,
            );
            if (res.ok) {
              const data = await res.json();
              if (data.countryCode || data.countryName) {
                const detected = {
                  country: data.countryName || "India",
                  countryCode: (data.countryCode || "IN").toUpperCase(),
                  state: data.principalSubdivision || "Maharashtra",
                  city: data.city || data.locality || "Mumbai",
                };
                updateLocation(detected);
                setDetectingGps(false);
                return { success: true, location: detected, source: "gps" };
              }
            }
          } catch (geoErr) {
            console.warn("BigDataCloud failed, trying OpenStreetMap:", geoErr);
          }

          // Fallback to OpenStreetMap Nominatim
          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lon}&addressdetails=1`,
            );
            if (res.ok) {
              const data = await res.json();
              const addr = data.address || {};
              const detected = {
                country: addr.country || "India",
                countryCode: (addr.country_code || "in").toUpperCase(),
                state: addr.state || addr.region || "Maharashtra",
                city: addr.city || addr.town || addr.village || addr.suburb || "Mumbai",
              };
              updateLocation(detected);
              setDetectingGps(false);
              return { success: true, location: detected, source: "gps" };
            }
          } catch (nomErr) {
            console.warn("Nominatim failed:", nomErr);
          }
        }
      }

      // 2. Fallback: IP-based location auto-detection (works if GPS is blocked or disabled)
      try {
        const ipRes = await fetch("https://ipwho.is/");
        if (ipRes.ok) {
          const ipData = await ipRes.json();
          if (ipData.success !== false && (ipData.city || ipData.country)) {
            const detected = {
              country: ipData.country || "India",
              countryCode: (ipData.country_code || "IN").toUpperCase(),
              state: ipData.region || "Maharashtra",
              city: ipData.city || "Mumbai",
            };
            updateLocation(detected);
            setDetectingGps(false);
            return { success: true, location: detected, source: "ip" };
          }
        }
      } catch (ipErr) {
        console.warn("ipwho.is failed, trying ipapi.co:", ipErr);
      }

      try {
        const ipRes2 = await fetch("https://ipapi.co/json/");
        if (ipRes2.ok) {
          const ipData = await ipRes2.json();
          if (ipData.city || ipData.country_name) {
            const detected = {
              country: ipData.country_name || "India",
              countryCode: (ipData.country_code || "IN").toUpperCase(),
              state: ipData.region || "Maharashtra",
              city: ipData.city || "Mumbai",
            };
            updateLocation(detected);
            setDetectingGps(false);
            return { success: true, location: detected, source: "ip" };
          }
        }
      } catch (ipErr2) {
        console.warn("ipapi.co failed:", ipErr2);
      }

      setDetectingGps(false);
      return {
        success: false,
        message: "Could not auto-detect location. Please select your country and state manually.",
      };
    } catch (err) {
      console.error("detectGpsLocation error:", err);
      setDetectingGps(false);
      return {
        success: false,
        message: "Failed to detect location. Please select manually.",
      };
    }
  };

  return (
    <LocationContext.Provider
      value={{
        userLocation,
        setUserLocation: updateLocation,
        isLocationModalOpen,
        setIsLocationModalOpen,
        detectGpsLocation,
        detectingGps,
        COUNTRIES,
        STATES_BY_COUNTRY,
        POPULAR_LOCATIONS,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocationContext = () => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error("useLocationContext must be used within a LocationProvider");
  }
  return context;
};
