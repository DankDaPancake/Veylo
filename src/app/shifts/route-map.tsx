"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

export interface RouteMapStop {
  orderId: string;
  orderCode: string;
  deliveryAddress: string;
  coordinates: { latitude: number; longitude: number } | null;
}

export function RouteMap({
  stops,
  forceUnavailable = false,
}: {
  stops: RouteMapStop[];
  forceUnavailable?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tileError, setTileError] = useState(false);

  const mappedStops = stops
    .map((stop, index) => ({ ...stop, sequence: index + 1 }))
    .filter((stop): stop is RouteMapStop & { sequence: number; coordinates: { latitude: number; longitude: number } } =>
      stop.coordinates !== null,
    );
  const unmappedStops = stops
    .map((stop, index) => ({ ...stop, sequence: index + 1 }))
    .filter((stop) => stop.coordinates === null);

  const mappedKey = mappedStops.map((s) => `${s.sequence}:${s.orderId}:${s.coordinates.latitude}:${s.coordinates.longitude}`).join("|");

  useEffect(() => {
    if (forceUnavailable || mappedStops.length === 0 || !containerRef.current) return;

    let cancelled = false;
    let mapInstance: { remove: () => void } | null = null;

    async function initMap() {
      try {
        const L = await import("leaflet");
        if (cancelled || !containerRef.current) return;

        const first = mappedStops[0].coordinates;
        const map = L.map(containerRef.current, { zoomControl: true }).setView(
          [first.latitude, first.longitude],
          13,
        );
        mapInstance = map;

        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        });
        tiles.on("load", () => {
          if (!cancelled) setTileError(false);
        });
        tiles.on("tileerror", () => {
          if (!cancelled) setTileError(true);
        });
        tiles.addTo(map);

        const latLngs: [number, number][] = [];
        for (const stop of mappedStops) {
          const latLng: [number, number] = [stop.coordinates.latitude, stop.coordinates.longitude];
          latLngs.push(latLng);
          const icon = L.divIcon({
            className: "veylo-stop-pin",
            html: `<span style="display:grid;place-items:center;width:28px;height:28px;border-radius:999px;background:#006c52;color:#fff;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)">${stop.sequence}</span>`,
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          });
          const popupEl = document.createElement("div");
          const titleEl = document.createElement("strong");
          titleEl.textContent = `#${stop.sequence} ${stop.orderCode}`;
          const addrEl = document.createElement("div");
          addrEl.textContent = stop.deliveryAddress;
          popupEl.append(titleEl, addrEl);
          L.marker(latLng, { icon }).bindPopup(popupEl).addTo(map);
        }

        if (latLngs.length > 1) {
          L.polyline(latLngs, { color: "#006c52", weight: 3, opacity: 0.85 }).addTo(map);
          map.fitBounds(latLngs, { padding: [28, 28], maxZoom: 15 });
        }
      } catch {
        if (!cancelled) setTileError(true);
      }
    }

    void initMap();
    return () => {
      cancelled = true;
      mapInstance?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceUnavailable, mappedKey]);

  const unavailable = forceUnavailable || tileError;

  return (
    <div data-testid="route-overview">
      {stops.length === 0 ? (
        <p className="text-sm text-slate-600">Select orders to preview the planned route sequence.</p>
      ) : (
        <>
          {mappedStops.length > 0 && !forceUnavailable ? (
            <div
              ref={containerRef}
              className="h-64 w-full overflow-hidden rounded-xl border border-slate-300 bg-slate-100"
              aria-label="OpenStreetMap route overview"
            />
          ) : (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status">
              {forceUnavailable
                ? "Map preview unavailable — stop ordering and shift publication remain fully usable."
                : "No stop coordinates available for map display — ordered stop list remains fully usable."}
            </div>
          )}

          {unavailable && mappedStops.length > 0 && !forceUnavailable && (
            <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950" role="status">
              OpenStreetMap tiles failed to load; route sequence below remains active and publishable.
            </p>
          )}

          {unmappedStops.length > 0 && (
            <p className="mt-2 text-xs text-slate-700">
              Coordinates unavailable for:{" "}
              {unmappedStops.map((stop) => `#${stop.sequence} ${stop.orderCode}`).join(", ")}
            </p>
          )}
        </>
      )}
    </div>
  );
}
