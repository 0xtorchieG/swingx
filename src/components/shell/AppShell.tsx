import { Suspense } from "react";
import { TopNav } from "./TopNav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ocean-800 focus:px-4 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>
      <Suspense fallback={<TopNavFallback />}>
        <TopNav />
      </Suspense>
      <main id="main-content" className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}

function TopNavFallback() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_oklab,var(--ocean-950)_72%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold tracking-tight text-foam">SwingX</p>
        </div>
        <div className="h-8" />
      </div>
    </header>
  );
}
