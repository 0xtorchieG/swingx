"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Overview", match: (path: string) => path === "/" },
  {
    href: "/network",
    label: "People & Network",
    match: (path: string) => path === "/network" || path.startsWith("/people"),
  },
  {
    href: "/groups",
    label: "Groups & Expertise",
    match: (path: string) => path.startsWith("/groups"),
  },
  {
    href: "/agents",
    label: "Agents",
    match: (path: string) => path.startsWith("/agents"),
  },
  {
    href: "/collaborate",
    label: "Collaborate",
    match: (path: string) => path.startsWith("/collaborate"),
  },
  {
    href: "/activity",
    label: "Activity",
    match: (path: string) => path.startsWith("/activity"),
  },
] as const;

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_oklab,var(--ocean-950)_72%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="group flex flex-col">
              <span className="text-lg font-semibold tracking-tight text-foam">
                SwingX
              </span>
              <span className="text-[11px] uppercase tracking-[0.22em] text-muted">
                When everything clicks.
              </span>
            </Link>
            <div
              className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm text-mist"
              title="One demo organization is available"
            >
              <span className="size-1.5 rounded-full bg-teal" aria-hidden="true" />
              <span className="font-medium text-foam">SwingX Rowing Club</span>
              <span className="hidden text-muted sm:inline">demo</span>
            </div>
          </div>
          <p className="max-w-xl text-xs leading-5 text-muted">
            Organizational demo environment · collective intelligence for a living
            network of people, not a member list.
          </p>
        </div>
        <nav aria-label="Primary" className="flex flex-wrap gap-1">
          {links.map((link) => {
            const active = link.match(pathname);

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm transition ${
                  active
                    ? "bg-foam/10 text-foam"
                    : "text-mist hover:bg-foam/5 hover:text-foam"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
