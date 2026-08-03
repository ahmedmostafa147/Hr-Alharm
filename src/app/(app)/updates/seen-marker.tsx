"use client";

import { useEffect } from "react";

export const SEEN_KEY = "alharm:seen-version";

/** بيسجّل إن المستخدم شاف آخر تحديث، فالنقطة الحمرا تختفي */
export function SeenMarker({ version }: { version: string }) {
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, version);
      window.dispatchEvent(new Event("alharm:version-seen"));
    } catch {
      // المتصفح مانع التخزين — مش مشكلة، النقطة هتفضل ظاهرة وبس
    }
  }, [version]);
  return null;
}
