"use client";

import { useEffect, useState } from "react";

const ART_DEFER_TIMEOUT_MS = 1300;

/**
 * Decorative layered-depth backdrop for non-experience routes. The CSS
 * perspective layers and gradients render on the server with no image bytes in
 * the critical shell; the compressed banner art is deferred until the browser
 * is idle after first paint so it never enters the critical transfer.
 */
export function RouteBackdrop() {
  const [artSource, setArtSource] = useState<string | null>(null);

  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const load = () => {
      setArtSource(
        window.matchMedia("(min-width: 900px)").matches
          ? "/atrium/banner-1920.webp"
          : "/atrium/banner-960.webp",
      );
    };
    const idleWindow = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    if (typeof idleWindow.requestIdleCallback === "function") {
      idleId = idleWindow.requestIdleCallback(load, {
        timeout: ART_DEFER_TIMEOUT_MS,
      });
    } else {
      timeoutId = setTimeout(load, ART_DEFER_TIMEOUT_MS);
    }

    return () => {
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, []);

  const artStyle = artSource
    ? { backgroundImage: `url("${artSource}")` }
    : undefined;

  return (
    <div
      aria-hidden="true"
      className="route-backdrop"
      data-art-loaded={artSource ? "true" : "false"}
      data-route-backdrop=""
    >
      <div className="route-backdrop-scene">
        <span
          className="route-backdrop-layer route-backdrop-far"
          style={artStyle}
        />
        <span
          className="route-backdrop-layer route-backdrop-mid"
          style={artStyle}
        />
        <span className="route-backdrop-arc" />
      </div>
      <span className="route-backdrop-scrim" />
    </div>
  );
}
