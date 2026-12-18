"use client";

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
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-foam/10 px-4 py-2 text-sm text-foam hover:bg-foam/15"
      >
        Try again
      </button>
    </div>
  );
}
