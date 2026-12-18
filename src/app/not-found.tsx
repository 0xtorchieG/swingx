import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel mx-auto max-w-lg rounded-[28px] p-8">
      <p className="text-[11px] uppercase tracking-[0.22em] text-teal">Not found</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">
        That part of the organization is not here
      </h1>
      <p className="mt-3 text-sm leading-6 text-mist">
        The person or group you asked for is not in the demo organization.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex rounded-full bg-foam/10 px-4 py-2 text-sm text-foam hover:bg-foam/15"
      >
        Back to overview
      </Link>
    </div>
  );
}
