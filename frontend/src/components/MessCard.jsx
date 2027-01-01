import { Link } from "react-router-dom";
import { pickDishImageForMess, resolveMessCoverImage } from "../utils/dishImages";

export default function MessCard({ mess }) {
  const messId = mess._id || mess.id;
  const isOpen = mess.isOpen !== false;
  const coverImage = resolveMessCoverImage(mess);
  const fallbackImage = pickDishImageForMess({
    id: messId,
    name: mess.name,
    locality: mess.locality,
    city: mess.address?.city || mess.city,
  });

  // Compute walking time from distance if available (average walking speed 4.5 km/h)
  const walkingMinutes =
    mess.distanceKm !== undefined
      ? Math.max(2, Math.round((mess.distanceKm / 4.5) * 60))
      : null;

  // Determine actual starting plate price from active thalis or mess pricing
  const effectivePrice = (() => {
    if (mess.activeThalis && Array.isArray(mess.activeThalis) && mess.activeThalis.length > 0) {
      const activePrices = mess.activeThalis
        .filter((t) => t.isActive !== false && Number(t.sellingPrice) > 0)
        .map((t) => Number(t.sellingPrice));
      if (activePrices.length > 0) {
        return Math.min(...activePrices);
      }
    }
    if (mess.pricePerMeal && mess.pricePerMeal !== 80) {
      return mess.pricePerMeal;
    }
    return 65;
  })();

  return (
    <Link
      to={`/mess/${messId}`}
      className="group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs hover:shadow-md hover:border-gray-200 transition-all duration-200 flex flex-col justify-between active:scale-[0.99]"
    >
      {/* ── PHOTO CONTAINER ── */}
      <div className="relative h-40 sm:h-48 w-full bg-gray-100 overflow-hidden">
        <img
          src={coverImage}
          alt={mess.name}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = fallbackImage;
          }}
          className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500 ease-out"
          loading="lazy"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/15 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
          <span className="bg-black/60 backdrop-blur-md text-white text-xs font-medium px-2.5 py-0.5 rounded-full">
            {mess.locality}
          </span>

          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full backdrop-blur-md ${
              isOpen ? "bg-green-600/90 text-white" : "bg-gray-800/90 text-gray-200"
            }`}
          >
            {isOpen ? "Open" : "Closed"}
          </span>
        </div>

        {/* Bottom Overlay: Cuisine & Rating */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 z-10">
          <span className="text-white text-xs font-medium drop-shadow-sm">
            {mess.cuisineType || "Homestyle Thali"}
          </span>

          <span className="bg-green-700 text-white text-xs font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
            <span>4.3</span>
            <span>★</span>
          </span>
        </div>
      </div>

      {/* ── CLEAN CARD CONTENT ── */}
      <div className="p-3.5 sm:p-4 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-base text-gray-900 group-hover:text-orange-600 transition-colors leading-snug line-clamp-1">
            {mess.name}
          </h3>
          <span className="text-sm font-bold text-gray-900 shrink-0">
            ₹{effectivePrice}<span className="text-xs font-normal text-gray-500">/meal</span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
          <p className="line-clamp-1 flex-1">
            {mess.todayMenu?.lunch || "Fresh Phulkas, Dal, Sabzi & Rice"}
          </p>
          {mess.distanceKm !== undefined && (
            <span className="font-medium text-gray-600 shrink-0">
              {mess.distanceKm < 1 ? `${Math.round(mess.distanceKm * 1000)}m` : `${mess.distanceKm.toFixed(1)} km`}
              {walkingMinutes ? ` • ${walkingMinutes}m` : ""}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}