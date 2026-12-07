"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export interface MapPick {
  n: number;
  title: string;
  lat: number;
  lng: number;
}

/**
 * OpenStreetMap view of the mix: the group's starting area plus numbered picks.
 * Leaflet is loaded only when this component mounts (i.e. when someone opens the
 * map), so no tile requests happen unless asked. Tiles send only the site origin
 * as referrer, never the plan URL (which contains the secret token).
 */
export function MixMap({
  origin,
  originLabel,
  picks,
  startLabel,
}: {
  origin: { lat: number; lng: number } | null;
  originLabel: string;
  picks: MapPick[];
  startLabel: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  // Parents rebuild these arrays every render; redraw only when the content changes.
  const key = JSON.stringify({ origin, originLabel, picks, startLabel });

  useEffect(() => {
    const { origin, originLabel, picks, startLabel } = JSON.parse(key) as {
      origin: { lat: number; lng: number } | null;
      originLabel: string;
      picks: MapPick[];
      startLabel: string;
    };
    let map: import("leaflet").Map | null = null;
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        referrerPolicy: "strict-origin-when-cross-origin",
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);

      const pin = (html: string, cls: string) =>
        L.divIcon({ html, className: cls, iconSize: [34, 34], iconAnchor: [17, 17] });
      const points: Array<[number, number]> = [];

      if (origin) {
        L.marker([origin.lat, origin.lng], { icon: pin("📍", "rally-pin rally-pin-start"), title: startLabel })
          .addTo(map)
          .bindTooltip(`${startLabel}: ${originLabel}`);
        points.push([origin.lat, origin.lng]);
      }
      for (const p of picks) {
        L.marker([p.lat, p.lng], { icon: pin(String(p.n).padStart(2, "0"), "rally-pin"), title: p.title })
          .addTo(map)
          .bindTooltip(`${String(p.n).padStart(2, "0")} · ${p.title}`);
        points.push([p.lat, p.lng]);
      }
      if (points.length === 1) map.setView(points[0]!, 14);
      else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 15 });
      else map.setView([17.385, 78.4867], 11); // Hyderabad
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [key]);

  return <div ref={el} className="h-80 w-full overflow-hidden rounded-2xl sm:h-96" />;
}
