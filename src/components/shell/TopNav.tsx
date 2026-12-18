"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(href: string) {
    setOpen(false);
    setMenuOpen(false);
    router.push(href);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="md:hidden" aria-label="Open navigation">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72">
                <SheetHeader>
                  <SheetTitle>SwingX</SheetTitle>
                </SheetHeader>
                <nav aria-label="Primary" className="flex flex-col gap-1 px-4">
                  {links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={link.match(pathname) ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        "rounded-lg px-3 py-2 text-sm",
                        link.match(pathname)
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <Link href="/" className="flex flex-col">
              <span className="text-lg font-semibold tracking-tight text-foreground">SwingX</span>
              <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                When everything clicks.
              </span>
            </Link>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="hidden items-center gap-2 rounded-full border border-border px-3 py-1 text-sm text-mist focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex"
                >
                  <span className="size-1.5 rounded-full bg-teal" aria-hidden="true" />
                  <span className="font-medium text-foreground">SwingX Rowing Club</span>
                  <span className="text-muted-foreground">demo</span>
                </button>
              </PopoverTrigger>
              <PopoverContent>
                <PopoverHeader>
                  <PopoverTitle>Demo organization</PopoverTitle>
                  <PopoverDescription>
                    One club is loaded in this environment. People, groups and agents
                    come from the organizational record.
                  </PopoverDescription>
                </PopoverHeader>
              </PopoverContent>
            </Popover>
          </div>
          <Button variant="outline" onClick={() => setOpen(true)} className="text-muted-foreground">
            <Search />
            <span className="hidden sm:inline">Jump</span>
            <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-[10px] sm:inline">⌘K</kbd>
          </Button>
        </div>
        <nav aria-label="Primary" className="hidden flex-wrap gap-1 md:flex">
          {links.map((link) => {
            const active = link.match(pathname);

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <CommandDialog open={open} onOpenChange={setOpen} title="Jump" description="Go to a SwingX page">
        <CommandInput placeholder="Overview, people, agents…" />
        <CommandList>
          <CommandEmpty>No matching page.</CommandEmpty>
          <CommandGroup heading="Pages">
            {links.map((link) => (
              <CommandItem key={link.href} value={link.label} onSelect={() => go(link.href)}>
                {link.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </header>
  );
}
