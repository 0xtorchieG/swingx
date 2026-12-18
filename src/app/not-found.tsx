import Link from "next/link";
import { Button } from "@/components/ui/button";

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
      <Button asChild variant="outline" className="mt-6">
        <Link href="/">Back to overview</Link>
      </Button>
    </div>
  );
}
