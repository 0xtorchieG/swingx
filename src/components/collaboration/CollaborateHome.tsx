"use client";

import Link from "next/link";
import { useActionState, useMemo } from "react";
import { startIntroductoryRowingCollaboration } from "@/app/collaborate/actions";
import { DEFAULT_ROWING_DAY_OBJECTIVE } from "@/agents/collaboration/workflow";
import { presentationFor, sortByWorkflow } from "@/components/agents/agent-presentation";
import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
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
  const team = useMemo(() => sortByWorkflow(agents), [agents]);

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-8">
        <ol className="grid gap-8 md:grid-cols-3">
          {team.map((agent, index) => {
            const voice = presentationFor(agent);

            return (
              <li key={agent.agentId} className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">0{index + 1}</p>
                <AgentCharacter
                  character={resolveAgentCharacter({
                    definitionId: agent.definitionId,
                    name: agent.name,
                  })}
                  size="hero"
                  className="h-28 w-28 md:h-36 md:w-36"
                />
                <div>
                  <h2 className="text-base font-semibold tracking-tight">{voice.shortName}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{voice.summary}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <form action={formAction} className="flex flex-col gap-4 border-t border-border pt-8">
          <label className="flex flex-col gap-3">
            <span className="text-xl font-semibold tracking-tight">
              What would you like your organization to achieve?
            </span>
            <Textarea
              name="objective"
              required
              rows={6}
              maxLength={4000}
              defaultValue={DEFAULT_ROWING_DAY_OBJECTIVE}
              placeholder="What would you like your organization to achieve?"
              disabled={pending}
              className="min-h-40 text-base leading-7"
            />
          </label>
          <Button type="submit" disabled={pending} className="w-fit">
            {pending ? "Opening workspace…" : "Start collaboration"}
          </Button>
          {state?.error ? (
            <p className="text-sm text-coral" role="alert">
              {state.error}
            </p>
          ) : null}
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Your agents work together to create a shared plan. You remain in control of decisions
            and commitments.
          </p>
        </form>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Earlier work</h2>
        {collaborations.length === 0 ? (
          <EmptyState
            title="No collaborations yet"
            body="Start with an objective. The team will prepare a shared plan you can review. Conversations with a single agent stay on Agents."
          />
        ) : (
          <ul className="border-y border-border">
            {collaborations.map((item) => (
              <li key={item.id} className="border-b border-border last:border-b-0">
                <Link
                  href={`/collaborate/${item.id}`}
                  className="flex flex-col gap-2 py-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">{item.workflowTitle}</p>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">{item.objective}</p>
                  <p className="text-xs text-muted-foreground">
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
