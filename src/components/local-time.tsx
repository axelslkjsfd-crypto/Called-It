"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

// Dates are formatted in the browser so they show in the viewer's time zone,
// not the server's (Vercel runs in UTC).
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    never,
    () => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }),
    () => "…",
  );
  return <time dateTime={iso}>{text}</time>;
}
