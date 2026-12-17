"use client";

import { ExternalLink, Globe, MapPin, Navigation, Phone, Star } from "lucide-react";

export default function LocationResultsCard({ locationData }) {
  if (!locationData || !locationData.places?.length) return null;

  const { center, places } = locationData;
  const osmEmbedUrl =
    center?.lat && center?.lng
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${center.lng - 0.03}%2C${
          center.lat - 0.02
        }%2C${center.lng + 0.03}%2C${center.lat + 0.02}&layer=mapnik&marker=${center.lat}%2C${
          center.lng
        }`
      : null;

  return (
    <div className="mt-3 space-y-3">
      {osmEmbedUrl && (
        <div className="overflow-hidden rounded-xl border border-buddy-border bg-buddy-bg">
          <iframe
            title="Location Map"
            src={osmEmbedUrl}
            className="h-52 w-full border-0"
            loading="lazy"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {places.slice(0, 6).map((p, idx) => (
          <div
            key={p.id || idx}
            className="flex flex-col justify-between rounded-xl border border-buddy-border bg-buddy-bg p-3 text-xs"
          >
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-white">{p.name}</span>
                {p.rating && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                    <Star className="h-3 w-3 fill-current" />
                    {p.rating} {p.review_count ? `(${p.review_count})` : ""}
                  </span>
                )}
              </div>
              {p.recommendation_reason && (
                <div className="text-[11px] font-medium text-sky-300">{p.recommendation_reason}</div>
              )}
              <div className="flex items-start gap-1 text-[11px] text-slate-400">
                <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                <span>{p.address}</span>
              </div>
              {p.opening_hours && (
                <div className="text-[11px] text-slate-400">Hours: {p.opening_hours}</div>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-buddy-border pt-2 text-[11px]">
              {p.maps_url && (
                <a
                  href={p.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                >
                  <Navigation className="h-3 w-3" />
                  Directions
                </a>
              )}
              {p.website && (
                <a
                  href={p.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  <Globe className="h-3 w-3" />
                  Website
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
              {p.phone && (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Phone className="h-3 w-3" />
                  {p.phone}
                </span>
              )}
              <span className="ml-auto text-[10px] text-slate-500">{p.source}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
