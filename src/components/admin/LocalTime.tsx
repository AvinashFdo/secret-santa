"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** An ISO timestamp in the viewer's local time zone. Renders UTC on the server
 *  (and during hydration), then switches to local time in the browser. */
export function LocalTime({ iso }: { iso: string }) {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return <span>-</span>;
  const text = isClient
    ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : `${date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`;
  return <time dateTime={iso}>{text}</time>;
}
