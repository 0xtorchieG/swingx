"use client";

import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { presentationFor } from "@/components/agents/agent-presentation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type { AgentParticipant, AgentRunSummary } from "@/types/organizational-context";
import type { AgentRunStatus } from "@/types/organization";
import { AgentInvoke } from "./AgentInvoke";

export function AgentDetail({
  agent,
  recentRuns,
  suggestedPrompt,
  onClose,
}: {
  agent: AgentParticipant;
  recentRuns: AgentRunSummary[];
  suggestedPrompt: string;
  onClose?: () => void;
}) {
  const voice = presentationFor(agent);
  const character = resolveAgentCharacter({
    definitionId: agent.definitionId,
    name: agent.name,
  });
  const contributions = recentRuns.filter((run) => isContribution(run.status));
  const groups = voice.groups.length > 0 ? voice.groups : capabilityFallback(agent.capabilities);

  return (
    <aside
      className={`@container flex h-full flex-col gap-8 overflow-y-auto ${
        onClose ? "panel rounded-2xl p-5" : ""
      }`}
      aria-label={`${agent.name} details`}
    >
      <header className="flex flex-col gap-4 @min-[28rem]:flex-row @min-[28rem]:items-center @min-[28rem]:gap-6">
        <AgentCharacter character={character} size={onClose ? "lg" : "hero"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-sand">{voice.shortName}</p>
            {onClose ? (
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Clear
              </Button>
            ) : null}
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            {voice.voice}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{voice.summary}</p>
          <p className="mt-3">
            <StatusBadge status={agent.status} />
          </p>
        </div>
      </header>

      <section>
        <h3 className="text-base font-semibold tracking-tight">What this agent does</h3>
        <ul className="mt-4 grid gap-5 @min-[40rem]:grid-cols-3">
          {groups.map((group) => (
            <li key={group.title} className="border-t border-border pt-3">
              <p className="text-sm font-medium text-foreground">{group.title}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{group.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-base font-semibold tracking-tight">Recent contributions</h3>
        {contributions.length === 0 ? (
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Nothing recorded yet. Finished work from this agent will show up here.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col">
            {visibleContributions(contributions).map((run) => {
              const succeeded = run.status === "succeeded";

              return (
                <li key={run.id} className="border-t border-border py-3">
                  <p className="text-xs text-muted-foreground">
                    <span className={succeeded ? "text-foreground" : "text-coral"}>
                      {succeeded ? "Contributed" : "Did not finish"}
                    </span>
                    {" · "}
                    {formatStamp(run.completedAt ?? run.startedAt)}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-foreground">{contributionText(run)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border-t border-border pt-6">
        <AgentInvoke
          key={agent.definitionId}
          definitionId={agent.definitionId}
          suggestedPrompt={suggestedPrompt}
          title={voice.askTitle}
          prompt={voice.askPrompt}
          actionLabel={voice.askAction}
        />
      </section>

      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer rounded-md text-sm font-medium text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          Technical details
        </summary>
        <div className="mt-4 flex flex-col gap-5 text-sm">
          {agent.toolCategories.length > 0 ? (
            <div>
              <h4 className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                Tool categories
              </h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {agent.toolCategories.map((category) => (
                  <Badge key={category} variant="outline">
                    {category}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
          {agent.allowedTools.length > 0 ? (
            <div>
              <h4 className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Tools</h4>
              <ul className="mt-2 flex flex-col gap-1">
                {agent.allowedTools.map((tool) => (
                  <li key={tool} className="font-mono text-xs text-muted-foreground">
                    {tool}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div>
            <h4 className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Execution history
            </h4>
            {recentRuns.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No executions recorded yet.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {recentRuns.map((run) => (
                  <li key={run.id} className="text-xs leading-5 text-muted-foreground">
                    <span className="text-foreground">{run.status}</span>
                    {run.toolName ? <span> · {run.toolName}</span> : null}
                    <span> · {formatStamp(run.startedAt)}</span>
                    {run.errorMessage ? <span className="text-coral"> · {run.errorMessage}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </details>
    </aside>
  );
}

function capabilityFallback(capabilities: string[]): { title: string; body: string }[] {
  return capabilities.slice(0, 3).map((capability) => ({
    title: capability,
    body: "Drawn from this agent’s recorded capabilities.",
  }));
}

function isContribution(status: AgentRunStatus): boolean {
  return status === "succeeded" || status === "failed" || status === "cancelled";
}

function visibleContributions(runs: AgentRunSummary[]): AgentRunSummary[] {
  const latest = runs.slice(0, 4);
  const failure = runs.find((run) => run.status !== "succeeded");

  if (!failure || latest.some((run) => run.id === failure.id)) {
    return latest;
  }

  return [...latest.slice(0, 3), failure];
}

function contributionText(run: AgentRunSummary): string {
  const preferred = run.status === "succeeded" ? run.responsePreview ?? run.inputPreview : run.inputPreview;
  const raw = (preferred ?? "").replace(/\s+/g, " ").trim();

  if (raw === "Persisted without tool calls.") {
    return "Completed a request. No written summary was stored.";
  }

  if (!raw) {
    return run.status === "succeeded"
      ? "Completed a request. The written result was not stored with this run."
      : "A request was recorded without a written summary.";
  }

  return humanizePreview(raw);
}

const ARTIFACT_LABELS: Record<string, string> = {
  consolidated_plan: "Prepared a consolidated plan",
  organizational_brief: "Prepared a brief for the team",
  event_plan: "Prepared an event plan",
  responsibility_proposals: "Suggested responsibilities",
  communications_draft: "Drafted a message",
};

function humanizePreview(raw: string): string {
  const type = raw.match(/"artifactType"\s*:\s*"([a-z_]+)"/)?.[1];
  const label = type ? ARTIFACT_LABELS[type] : undefined;

  if (label) {
    const objective = raw.match(/"objective(?:AndContext)?"\s*:\s*"((?:\\.|[^"\\]){0,180})/)?.[1];
    const readable = objective?.replace(/\\"/g, "\"").replace(/\\n/g, " ");
    return readable ? `${label}: ${clip(readable, 140)}` : `${label}.`;
  }

  return clip(raw, 180);
}

function clip(value: string, length: number): string {
  const text = value.replace(/#+\s*/g, "").replace(/\s+/g, " ").trim();
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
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
