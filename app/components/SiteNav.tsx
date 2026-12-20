"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { shouldShowSiteNav } from "../hostUx";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/presenter", label: "Host Controls" },
  { href: "/categories", label: "Categories" },
  { href: "/community", label: "Community" },
  { href: "/about", label: "About" },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function SiteNav() {
  const pathname = usePathname();

  if (!shouldShowSiteNav(pathname)) {
    return null;
  }

  return (
    <nav
      className="relative z-20 w-full border-b-2 border-[#00d4ff]/40 bg-black/80"
      style={{ boxShadow: "0 0 16px rgba(0, 212, 255, 0.15)" }}
      aria-label="Site"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link
          href="/"
          prefetch={false}
          className="text-sm font-black tracking-wide metallic-text"
        >
          THE FLOOR
        </Link>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {LINKS.map(({ href, label }) => {
            const active = isActive(pathname ?? "", href);
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className={`rounded-md border-2 px-3 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-[#00d4ff] text-[#00d4ff]"
                    : "border-white/20 text-white/80 hover:border-[#00d4ff] hover:text-[#00d4ff]"
                }`}
                style={
                  active
                    ? { boxShadow: "0 0 10px rgba(0, 212, 255, 0.3)" }
                    : undefined
                }
              >
                {label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
