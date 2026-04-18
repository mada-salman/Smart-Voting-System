"use client";

import { ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { UserRole } from "./types";

function safeNextPath(path: string | null): string | null {
  if (!path) return null;
  if (!path.startsWith("/")) return null;
  if (path.startsWith("//")) return null;
  return path;
}

export function resolvePostLoginRoute(isAdmin: boolean, nextPath?: string | null): string {
  const safeNext = safeNextPath(nextPath || null);
  if (safeNext) {
    if (isAdmin && safeNext.startsWith("/admin")) return safeNext;
    if (!isAdmin && (safeNext.startsWith("/app") || safeNext === "/")) return safeNext;
  }
  return isAdmin ? "/admin" : "/app";
}

export function RequireAuth({
  children,
  role,
}: {
  children: ReactNode;
  role: UserRole;
}) {
  const { auth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status === "loading") return;

    if (auth.status === "anonymous") {
      const next = encodeURIComponent(pathname || "/");
      router.replace(role === "admin" ? `/admin/login?next=${next}` : `/login?next=${next}`);
      return;
    }

    if (role === "admin" && !auth.user.isAdmin) {
      router.replace("/app");
      return;
    }

    if (role === "voter" && auth.user.isAdmin) {
      router.replace("/admin");
    }
  }, [auth, pathname, role, router]);

  if (auth.status !== "authenticated") {
    return <section className="surface">Validating session...</section>;
  }

  if ((role === "admin" && !auth.user.isAdmin) || (role === "voter" && auth.user.isAdmin)) {
    return <section className="surface">Redirecting to the correct portal...</section>;
  }

  return <>{children}</>;
}

export function RequireAnonymous({
  children,
  nextPath,
}: {
  children: ReactNode;
  nextPath?: string;
}) {
  const { auth } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status !== "authenticated") return;

    router.replace(resolvePostLoginRoute(auth.user.isAdmin, nextPath));
  }, [auth, nextPath, router]);

  if (auth.status === "loading") {
    return <section className="surface">Checking active session...</section>;
  }

  if (auth.status === "authenticated") {
    return <section className="surface">Redirecting...</section>;
  }

  return <>{children}</>;
}
