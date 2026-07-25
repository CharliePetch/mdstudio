"use client";

import { useCallback, useSyncExternalStore } from "react";
import { IconButton } from "./ui/controls";
import { IconMoon, IconSun } from "./ui/icons";

/**
 * The theme lives on `document.documentElement`, set by the pre-paint script in
 * the root layout. Reading it through an external store keeps the button in
 * step with the DOM without a post-mount state flip.
 */
const themeStore = {
  listeners: new Set<() => void>(),
  subscribe(listener: () => void) {
    themeStore.listeners.add(listener);
    return () => themeStore.listeners.delete(listener);
  },
  notify() {
    themeStore.listeners.forEach((listener) => listener());
  },
  getSnapshot() {
    return document.documentElement.dataset.theme === "dark";
  },
  getServerSnapshot() {
    return false;
  },
};

/** App-chrome theme only — documents keep their own, user-controlled styling. */
export default function ThemeToggle() {
  const dark = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getServerSnapshot
  );

  const toggle = useCallback(() => {
    const next = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = next ? "dark" : "light";
    document.documentElement.style.colorScheme = next ? "dark" : "light";
    try {
      localStorage.setItem("mds-theme", next ? "dark" : "light");
    } catch {
      // Private mode: the pre-paint script falls back to the system setting.
    }
    themeStore.notify();
  }, []);

  return (
    <IconButton
      label={dark ? "Switch to light" : "Switch to dark"}
      onClick={toggle}
    >
      {dark ? <IconMoon /> : <IconSun />}
    </IconButton>
  );
}
