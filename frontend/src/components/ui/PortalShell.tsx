"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode } from "react";
import { useAuth } from "@/features/auth/AuthProvider";

type PortalShellProps = {
  title: string;
  subtitle: string;
  links: Array<{ href: string; label: string }>;
  children: ReactNode;
};

export default function PortalShell({ title, subtitle, links, children }: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { auth, logout } = useAuth();

  const activeHref = links
    .filter((link) => pathname === link.href || pathname.startsWith(`${link.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  function onLogout() {
    logout();
    router.push(pathname.startsWith("/admin") ? "/admin/login" : "/login");
  }

  return (
    <div className="portal-layout">
      <aside className="portal-sidebar">
        <p className="portal-kicker">Smart Voting System</p>
        <h1 className="portal-title">{title}</h1>
        <p className="portal-subtitle">{subtitle}</p>

        <nav className="portal-nav">
          {links.map((link) => {
            const active = link.href === activeHref;
            return (
              <Link key={link.href} href={link.href} className={active ? "portal-link active" : "portal-link"}>
                {link.label}
              </Link>
            );
          })}
        </nav>

        {auth.status === "authenticated" ? (
          <div className="portal-session">
            <p>{auth.user.email}</p>
            <button type="button" className="btn subtle" onClick={onLogout}>
              Sign out
            </button>
          </div>
        ) : null}
      </aside>
      <section className="portal-main">{children}</section>
    </div>
  );
}
