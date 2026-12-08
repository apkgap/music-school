"use client";

import { useEffect, useState } from "react";
import { fetchAuthUser } from "@/lib/api";
import type { User } from "@/types/models";

interface CurrentUserState {
  user: User | null;
  loading: boolean;
}

/**
 * Resolves the signed-in user for page-level role gating.
 * AppShell already redirects on an invalid session, so errors here are
 * intentionally swallowed and treated as "no user yet".
 */
export function useCurrentUser(): CurrentUserState {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAuthUser()
      .then((current) => {
        if (active) setUser(current);
      })
      .catch(() => {
        // Session validation / redirect is owned by AppShell.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { user, loading };
}
