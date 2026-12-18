"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/network", label: "Social graph" },
  { href: "/people", label: "Directory" },
  { href: "/agents", label: "Agents" },
] as const;

export function NetworkTabs() {
  const pathname = usePathname();

  return (
    <div className="flex w-fit gap-1 rounded-full border border-line p-1">
      {tabs.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-full px-3 py-1 text-sm ${
              active ? "bg-foam/10 text-foam" : "text-mist hover:text-foam"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
