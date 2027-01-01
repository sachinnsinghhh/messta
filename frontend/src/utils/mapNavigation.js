export const DEFAULT_PUNE_LAT = 18.5204;
export const DEFAULT_PUNE_LNG = 73.8567;

export const PUNE_LOCALITY_COORDS = {
  "fc road": { lat: 18.5284, lng: 73.8427, label: "FC Road (Fergusson College)" },
  "fergusson college road": { lat: 18.5284, lng: 73.8427, label: "FC Road" },
  "kothrud": { lat: 18.5074, lng: 73.8077, label: "Kothrud (MIT Campus)" },
  "karve nagar": { lat: 18.487, lng: 73.816, label: "Karve Nagar (Cummins College)" },
  "deccan": { lat: 18.5167, lng: 73.8417, label: "Deccan Gymkhana" },
  "shivajinagar": { lat: 18.5314, lng: 73.8446, label: "Shivajinagar (COEP Tech)" },
  "viman nagar": { lat: 18.5679, lng: 73.9143, label: "Viman Nagar (Symbiosis)" },
  "hinjewadi": { lat: 18.5913, lng: 73.7389, label: "Hinjewadi Phase 1 (IT Hub)" },
  "hinjewadi phase 1": { lat: 18.5913, lng: 73.7389, label: "Hinjewadi Phase 1" },
  "baner": { lat: 18.559, lng: 73.7868, label: "Baner" },
  "wakad": { lat: 18.5987, lng: 73.7661, label: "Wakad" },
  "katraj": { lat: 18.4485, lng: 73.8588, label: "Katraj (PICT / BVDU)" },
  "swargate": { lat: 18.5018, lng: 73.8636, label: "Swargate" },
  "camp": { lat: 18.5133, lng: 73.877, label: "Pune Camp" },
};

export function sanitizeExternalUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    (lat !== 0 || lng !== 0)
  );
}

/**
 * Extracts latitude/longitude from a Google Maps URL or raw "lat, lng" string.
 */
export function parseMapsLocationInput(rawInput) {
  const raw = String(rawInput || "").trim();
  if (!raw) return { latitude: null, longitude: null, mapLink: "" };

  const safeUrl = sanitizeExternalUrl(raw);
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?)(?:,|%2C|\s+)(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];

  for (const regex of patterns) {
    const match = raw.match(regex);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (isValidLatLng(lat, lng)) {
        return {
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          mapLink: safeUrl,
        };
      }
    }
  }

  return { latitude: null, longitude: null, mapLink: safeUrl };
}

export function hasExactCoordinates(address) {
  if (!address) return false;
  const lat = Number(address.latitude);
  const lng = Number(address.longitude);
  if (!isValidLatLng(lat, lng)) return false;
  return Boolean(address.isLocationPinned) || lat !== DEFAULT_PUNE_LAT || lng !== DEFAULT_PUNE_LNG;
}

export function hasExactMessLocation(mess) {
  if (!mess) return false;
  return hasExactCoordinates(mess.address) || Boolean(sanitizeExternalUrl(mess.address?.mapLink));
}

/**
 * Resolves best available geo-coordinates for a mess (exact GPS pin first, then area lookup).
 */
export function getMessCoordinates(mess) {
  if (hasExactCoordinates(mess?.address)) {
    return {
      lat: Number(mess.address.latitude),
      lng: Number(mess.address.longitude),
    };
  }
  const key = mess?.locality?.toLowerCase().trim();
  if (key && PUNE_LOCALITY_COORDS[key]) {
    return PUNE_LOCALITY_COORDS[key];
  }
  return { lat: DEFAULT_PUNE_LAT, lng: DEFAULT_PUNE_LNG };
}

/**
 * Builds a Google Maps navigation link directly to the exact pinned mess or falls back to address search.
 */
export function getMessDirectionsUrl(mess) {
  if (!mess) return "https://www.google.com/maps";

  if (hasExactCoordinates(mess.address)) {
    const lat = Number(mess.address.latitude);
    const lng = Number(mess.address.longitude);
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }

  const savedMapLink = sanitizeExternalUrl(mess.address?.mapLink);
  if (savedMapLink) {
    return savedMapLink;
  }

  const queryParts = [
    mess.name,
    mess.address?.street,
    mess.locality,
    mess.address?.city || mess.city || "Pune",
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean);

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryParts.join(", "))}`;
}
