"use client";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="panel mx-auto max-w-xl rounded-[28px] p-8">
      <p className="text-[11px] uppercase tracking-[0.22em] text-coral">
        Could not load the organization
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">
        The organizational record is unavailable
      </h1>
      <p className="mt-3 text-sm leading-6 text-mist">
        {error.message ||
          "SwingX could not read the demo organization. No substitute data is shown."}
      </p>
      <Button type="button" variant="outline" onClick={reset} className="mt-6">
        Try again
      </Button>
    </div>
  );
}
