export interface TileEventSource {
  on(event: "loading" | "tileload" | "tileerror" | "load", handler: () => void): unknown;
}

/**
 * Leaflet fires `load` once every tile in the current view finishes or errors.
 * Only clear the offline error state after a cycle with zero errors and at least one loaded tile.
 */
export function attachTileErrorTracker(
  tiles: TileEventSource,
  onErrorChange: (hasError: boolean) => void,
) {
  let batchHadError = false;
  let batchLoadedCount = 0;

  tiles.on("loading", () => {
    batchHadError = false;
    batchLoadedCount = 0;
  });
  tiles.on("tileload", () => {
    batchLoadedCount += 1;
  });
  tiles.on("tileerror", () => {
    batchHadError = true;
    onErrorChange(true);
  });
  tiles.on("load", () => {
    if (!batchHadError && batchLoadedCount > 0) {
      onErrorChange(false);
    }
  });
}
