"use client";

import { useEffect } from "react";

/** Registers public/sw.js so the app opens without a connection. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    navigator.serviceWorker
      .register(`${base}/sw.js`, { scope: `${base}/` })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // The first visit loads its scripts before the worker is in control,
        // so hand it the list to cache. Otherwise that page breaks offline.
        const prefix = `${location.origin}${base}/_next/static/`;
        const urls = performance
          .getEntriesByType("resource")
          .map((e) => e.name)
          .filter((u) => u.startsWith(prefix));
        reg.active?.postMessage({ type: "cache", urls: [...new Set(urls)] });
      })
      .catch(() => {});
  }, []);
  return null;
}
