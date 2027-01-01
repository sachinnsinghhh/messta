import { useState } from "react";
import {
  DEFAULT_PUNE_LAT,
  DEFAULT_PUNE_LNG,
  parseMapsLocationInput,
  sanitizeExternalUrl,
} from "../utils/mapNavigation";

export default function MessLocationPicker({ value, onChange }) {
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [showManualCoords, setShowManualCoords] = useState(false);

  const street = value?.street || "";
  const mapLink = value?.mapLink || "";
  const latitude = value?.latitude ?? DEFAULT_PUNE_LAT;
  const longitude = value?.longitude ?? DEFAULT_PUNE_LNG;
  const isPinned = Boolean(value?.isLocationPinned);

  const updateField = (patch) => {
    onChange({
      street,
      mapLink,
      latitude,
      longitude,
      isLocationPinned: isPinned,
      ...patch,
    });
  };

  const handleCaptureCurrentGps = () => {
    setGpsError("");
    if (!navigator.geolocation) {
      setGpsError("GPS location is not supported on this device or browser.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const autoUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
        updateField({
          latitude: lat,
          longitude: lng,
          mapLink: autoUrl,
          isLocationPinned: true,
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Location permission denied. Please allow browser location access or paste a Google Maps link below.");
        } else {
          setGpsError("Could not detect GPS location. Try moving near a window or paste your Google Maps link below.");
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleMapLinkChange = (rawText) => {
    const parsed = parseMapsLocationInput(rawText);
    if (parsed.latitude !== null && parsed.longitude !== null) {
      updateField({
        mapLink: rawText,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        isLocationPinned: true,
      });
      setGpsError("");
      return;
    }
    updateField({
      mapLink: rawText,
      isLocationPinned: Boolean(sanitizeExternalUrl(rawText)) || isPinned,
    });
  };

  const handleClearPin = () => {
    setGpsError("");
    updateField({
      latitude: DEFAULT_PUNE_LAT,
      longitude: DEFAULT_PUNE_LNG,
      mapLink: "",
      isLocationPinned: false,
    });
  };

  const previewUrl =
    isPinned && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`
      : sanitizeExternalUrl(mapLink);

  return (
    <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <span className="text-[11px] font-bold text-stone-800 block">
            Exact Mess Location (For Customer Map Directions)
          </span>
          <p className="text-[11px] text-stone-500">
            Customers see your Locality first, then use this exact pin to reach your mess door via Maps.
          </p>
        </div>

        {isPinned ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Exact Pin Saved</span>
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold shrink-0">
            Not Pinned Yet
          </span>
        )}
      </div>

      {/* Exact Landmark / Shop Address */}
      <div>
        <label className="block text-[11px] font-medium text-stone-700 mb-1">
          Shop / Building &amp; Landmark
        </label>
        <input
          type="text"
          placeholder="e.g. Shop 4, Ground Floor, Near MIT Gate 2, Paud Road"
          value={street}
          onChange={(e) => updateField({ street: e.target.value })}
          className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition"
        />
      </div>

      {/* 1-Tap Current GPS Capture + Preview */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCaptureCurrentGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-60"
        >
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>{locating ? "Detecting GPS..." : "Use My Current GPS Location"}</span>
        </button>

        {previewUrl && (
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 text-xs font-semibold transition"
          >
            <span>Verify on Maps</span>
            <span>↗</span>
          </a>
        )}

        {isPinned && (
          <button
            type="button"
            onClick={handleClearPin}
            className="px-2.5 py-2 text-[11px] font-medium text-stone-500 hover:text-red-600 transition cursor-pointer"
          >
            Clear Pin
          </button>
        )}
      </div>

      {isPinned && (
        <div className="text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-mono">
          Coordinates: {Number(latitude).toFixed(6)}, {Number(longitude).toFixed(6)}
        </div>
      )}

      {gpsError && (
        <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 font-medium">
          {gpsError}
        </div>
      )}

      {/* Optional Google Maps Link / Manual Coordinates */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-medium text-stone-700">
            Or Paste Google Maps Link / Coordinates (Optional)
          </label>
          <button
            type="button"
            onClick={() => setShowManualCoords((s) => !s)}
            className="text-[10px] font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            {showManualCoords ? "Hide Lat/Lng" : "Enter Lat/Lng Manually"}
          </button>
        </div>
        <input
          type="text"
          placeholder="Paste Google Maps share link or 18.5074, 73.8077"
          value={mapLink}
          onChange={(e) => handleMapLinkChange(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition"
        />
      </div>

      {showManualCoords && (
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div>
            <label className="block text-[10px] font-semibold text-stone-600 mb-1">Latitude</label>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) =>
                updateField({
                  latitude: Number(e.target.value),
                  isLocationPinned: true,
                })
              }
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-300 rounded-lg text-stone-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-stone-600 mb-1">Longitude</label>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) =>
                updateField({
                  longitude: Number(e.target.value),
                  isLocationPinned: true,
                })
              }
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-300 rounded-lg text-stone-900"
            />
          </div>
        </div>
      )}
    </div>
  );
}
