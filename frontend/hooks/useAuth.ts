"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/services/api";
import type { AuthenticatedActor, Role } from "@/types/api";

export function useAuth(requiredRole?: Role) {
  const router = useRouter();
  const [actor, setActor] = useState<AuthenticatedActor | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await authApi.me();
      if (requiredRole && me.role !== requiredRole) {
        router.replace(me.redirect_path || "/auth/login");
        return;
      }
      setActor(me);
    } catch {
      router.replace("/auth/login");
    } finally {
      setLoading(false);
    }
  }, [requiredRole, router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setActor(null);
      router.replace("/auth/login");
    }
  }, [router]);

  return { actor, loading, logout, refresh };
}
