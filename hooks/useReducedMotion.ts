"use client";
import * as React from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

const subscribe = (changed: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};

/**
 * True when the visitor's device asks for less motion. Unlike the hook of the
 * same name in `motion`, it starts out false on the server *and* in the first
 * client render, so the two always match, and it follows later changes.
 *
 * `motion` keeps the first motion values it is handed in `style`, so an element
 * that drops them for reduced motion also needs a `key` that changes with it.
 */
export function useReducedMotion() {
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
