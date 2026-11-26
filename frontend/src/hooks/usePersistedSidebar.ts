"use client";

import { useCallback, useEffect, useState } from "react";

export const SIDEBAR_STORAGE_KEY = "qefas-sidebar-collapsed";
const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export function readPersistedSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === "true") return true;
    if (stored === "false") return false;

    const cookieMatch = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${SIDEBAR_COOKIE_NAME}=`));
    if (cookieMatch) {
      return cookieMatch.split("=")[1] === "false";
    }
  } catch {
    // Ignore storage read errors
  }
  return false;
}

export function writePersistedSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    document.cookie = `${SIDEBAR_COOKIE_NAME}=${!collapsed}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
  } catch {
    // Ignore storage write errors
  }
}

export function usePersistedSidebar(defaultCollapsed = false) {
  const [isCollapsed, setIsCollapsedState] = useState<boolean>(defaultCollapsed);

  useEffect(() => {
    setIsCollapsedState(readPersistedSidebarCollapsed());
  }, []);

  const setIsCollapsed = useCallback(
    (value: boolean | ((prev: boolean) => boolean)) => {
      setIsCollapsedState((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        writePersistedSidebarCollapsed(next);
        return next;
      });
    },
    []
  );

  return [isCollapsed, setIsCollapsed] as const;
}

