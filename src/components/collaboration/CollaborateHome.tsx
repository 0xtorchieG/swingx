"use client";

import Link from "next/link";
import { useActionState } from "react";
import { startIntroductoryRowingCollaboration } from "@/app/collaborate/actions";
import { DEFAULT_ROWING_DAY_OBJECTIVE } from "@/agents/collaboration/workflow";
import { EmptyState } from "@/components/ui/EmptyState";
import type { AgentParticipant } from "@/types/organizational-context";
import type { CollaborationSummary } from "@/types/collaboration";

export function CollaborateHome({
  collaborations,
  agents,
}: {
  collaborations: Array<CollaborationSummary & { workflowTitle: string }>;
  agents: AgentParticipant[];
}) {
  const [state, formAction, pending] = useActionState(
    startIntroductoryRowingCollaboration,
    null,
  );

  return (
    <div className="flex flex-col gap-8">
      <section className="panel rounded-[28px] p-6 sm:p-8">
        <p className="text-[11px] uppercase tracking-[0.18em] text-sand">
          Shared workflow
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">
          Introductory rowing day
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-mist">
          The Organization Coordinator, Event Planner and Communications Agent
          work as a team on one objective. They hand off a brief, an event plan
          and a communications draft, then the Coordinator synthesizes a single
          result. Nothing is assigned, sent or approved in this workspace.
        </p>

        <ol className="mt-6 grid gap-3 md:grid-cols-3">
          {agents.map((agent) => (
            <li
              key={agent.agentId}
              className="rounded-2xl border border-line px-4 py-4"
            >
              <p className="flex items-center gap-2 text-sm font-medium text-foam">
                <span className="size-2 rotate-45 bg-sand" aria-hidden="true" />
                {agent.name}
              </p>
              <p className="mt-2 text-sm leading-6 text-muted">{agent.purpose}</p>
            </li>
          ))}
        </ol>

        <form action={formAction} className="mt-8 flex flex-col gap-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-[0.18em] text-muted">
              Objective
            </span>
            <textarea
              name="objective"
              rows={3}
              maxLength={4000}
              defaultValue={DEFAULT_ROWING_DAY_OBJECTIVE}
              disabled={pending}
              className="min-h-[5.5rem] rounded-2xl border border-line bg-ocean-900/70 px-3 py-2 text-sm leading-6 text-foam outline-none ring-turquoise/40 focus:ring-2 disabled:opacity-60"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="w-fit rounded-full border border-line bg-foam/10 px-4 py-2 text-sm text-foam hover:bg-foam/15 disabled:opacity-60"
          >
            {pending ? "Opening workspace…" : "Start collaboration"}
          </button>
          {state?.error ? (
            <p className="text-sm text-coral" role="alert">
              {state.error}
            </p>
          ) : null}
        </form>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Previous collaborations</h2>
        {collaborations.length === 0 ? (
          <EmptyState
            title="No collaborations yet"
            body="Start the introductory rowing day workflow to create the first shared workspace. Individual agent conversations on Agents remain available."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {collaborations.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/collaborate/${item.id}`}
                  className="panel flex flex-col gap-2 rounded-2xl px-5 py-4 hover:border-teal/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-medium text-foam">{item.workflowTitle}</p>
                    <StatusChip status={item.status} />
                  </div>
                  <p className="text-sm leading-6 text-mist">{item.objective}</p>
                  <p className="text-xs text-muted">
                    {item.initiativeTitle ? `${item.initiativeTitle} · ` : ""}
                    {formatStamp(item.createdAt)}
                    {item.errorMessage ? ` · ${item.errorMessage}` : ""}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function StatusChip({ status }: { status: string }) {
  const tone =
    status === "completed"
      ? "text-teal"
      : status === "failed"
        ? "text-coral"
        : status === "running"
          ? "text-sand"
          : "text-muted";

  return (
    <span className={`text-[11px] uppercase tracking-[0.16em] ${tone}`}>
      {status.replace("_", " ")}
    </span>
  );
}

function formatStamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
