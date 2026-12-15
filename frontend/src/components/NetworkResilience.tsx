"use client";

import { useEffect } from "react";

/**
 * Makes every API call on the site retry automatically when the server is
 * momentarily busy or restarting, so students see a short delay instead of an
 * error.
 *
 * Retried: network failures and 502/503/504 answers (the proxy sends these when
 * the app could not take the request).
 *   - Reads (GET/HEAD): retried on all of the above.
 *   - Writes (POST/PUT/...): retried only on 502/503, which mean the request
 *     never reached the app, so nothing is ever saved twice.
 */
const RETRY_DELAYS_MS = [700, 1500, 3000, 5000];

declare global {
  interface Window {
    __iaFetchPatched?: boolean;
  }
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function installFetchRetry() {
    if (typeof window === "undefined" || window.__iaFetchPatched) return;
    window.__iaFetchPatched = true;

    const originalFetch = window.fetch.bind(window);

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const sameOriginApi = url.startsWith("/api/") || url.startsWith(`${window.location.origin}/api/`);
      // Request objects and streamed bodies can only be sent once.
      const replayable = !(input instanceof Request) && !(init?.body instanceof ReadableStream);
      if (!sameOriginApi || !replayable) return originalFetch(input, init);

      const method = (init?.method || "GET").toUpperCase();
      const isRead = method === "GET" || method === "HEAD";

      for (let attempt = 0; ; attempt++) {
        const last = attempt >= RETRY_DELAYS_MS.length;
        try {
          const res = await originalFetch(input, init);
          const retryable = isRead ? [502, 503, 504].includes(res.status) : [502, 503].includes(res.status);
          if (!retryable || last) return res;
          const retryAfter = Number(res.headers.get("Retry-After"));
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : RETRY_DELAYS_MS[attempt]);
        } catch (err) {
          // Network error. A write may or may not have arrived, so only retry reads.
          if (!isRead || last || init?.signal?.aborted) throw err;
          await sleep(RETRY_DELAYS_MS[attempt]);
        }
      }
    };
}

// Install as soon as this file loads in the browser, before any page fetches.
installFetchRetry();

export default function NetworkResilience() {
  useEffect(() => {
    installFetchRetry();
  }, []);
  return null;
}
