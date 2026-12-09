"use client";

import { useSyncExternalStore } from "react";
import { useAuthStore } from "@/app/(auth)/login/services/auth-store";

const subscribeNoop = () => () => {};

/**
 * Whether the visitor has a signed-in session, read only after hydration so persisted client
 * state never causes a server/client markup mismatch.
 */
export function useSignedIn(): boolean {
  const hasMounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return hasMounted && isAuthenticated;
}
