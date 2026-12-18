"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import {
  advanceCollaborationAction,
  retryCollaborationStepAction,
} from "@/app/collaborate/actions";
import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { ArtifactView } from "@/components/collaboration/ArtifactView";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/ui/status-badge";
import type { CollaborationWorkspaceView } from "@/agents/collaboration/public";
import type { CollaborationStepStatus } from "@/types/collaboration";

export function CollaborationWorkspace({
  view,
}: {
  view: CollaborationWorkspaceView;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inFlight = useRef(false);
  const stepSignature = view.steps.map((step) => step.status).join("|");

  useEffect(() => {
    if (!view.canAdvance || pending || inFlight.current) {
      return;
    }

    inFlight.current = true;
    startTransition(async () => {
      const result = await advanceCollaborationAction(view.id);
      if (result.error) {
        setError(result.error);
      }
      inFlight.current = false;
      router.refresh();
    });
  }, [view.canAdvance, view.id, stepSignature, pending, router]);

  function retry() {
    if (inFlight.current) {
      return;
    }

    inFlight.current = true;
    setError(null);
    startTransition(async () => {
      const result = await retryCollaborationStepAction(view.id);
      if (result.error) {
        setError(result.error);
      }
      inFlight.current = false;
      router.refresh();
    });
  }

  const completed = view.steps.filter((step) => step.status === "completed").length;
  const progress = view.steps.length === 0 ? 0 : Math.round((completed / view.steps.length) * 100);
  const working = pending || view.steps.some((step) => step.status === "running");
  const consolidated = view.artifacts.find(
    (artifact) => artifact.artifactType === "consolidated_plan",
  );
  const supporting = view.artifacts.filter(
    (artifact) => artifact.artifactType !== "consolidated_plan",
  );

  return (
    <div className="flex flex-col gap-8">
      <Card className="shadow-panel">
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-[11px] uppercase tracking-[0.18em] text-sand">
                {view.workflowTitle}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {view.objective}
              </h2>
              {view.initiativeTitle ? (
                <p className="mt-2 text-sm text-mist">Initiative · {view.initiativeTitle}</p>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  No initiative is linked to this workspace.
                </p>
              )}
            </div>
            <StatusBadge status={view.status} />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {completed} of {view.steps.length} steps complete
              </span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} aria-label="Collaboration progress" />
          </div>

          <ol className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-0">
            {view.participants.map((participant, index) => {
              const character = resolveAgentCharacter({
                definitionId: participant.definitionId,
                name: participant.name,
              });
              const step = view.steps.find(
                (item) => item.agentDefinitionId === participant.definitionId,
              );

              return (
                <li key={participant.definitionId} className="flex min-w-0 flex-1 items-center gap-3">
                  <AgentCharacter
                    character={character}
                    size="lg"
                    presence={presenceFor(step?.status)}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{participant.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {step ? step.status.replaceAll("_", " ") : "On the team"}
                    </p>
                  </div>
                  {index < view.participants.length - 1 ? (
                    <span className="mx-2 hidden h-px w-8 shrink-0 bg-border sm:block" aria-hidden="true" />
                  ) : null}
                </li>
              );
            })}
          </ol>

          {working ? (
            <p className="text-sm text-muted-foreground" role="status">
              The team is working through the objective. Finished steps stay visible.
            </p>
          ) : null}
          {error || view.errorMessage ? (
            <p className="text-sm text-coral" role="alert">
              {error ?? view.errorMessage}
            </p>
          ) : null}
          {view.canRetry ? (
            <Button type="button" variant="outline" onClick={retry} disabled={pending}>
              <RotateCcw />
              {pending ? "Retrying…" : "Retry failed step"}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <section className="flex flex-col">
        <h2 className="text-lg font-semibold tracking-tight">How the team worked</h2>
        <ol className="mt-2">
          {view.steps.map((step, index) => {
            const character = resolveAgentCharacter({
              definitionId: step.agentDefinitionId,
              name: step.agentName,
            });
            const next = view.steps[index + 1];

            return (
              <li
                key={step.id}
                className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-t border-border py-6"
              >
                <div className="flex flex-col items-center">
                  <AgentCharacter
                    character={character}
                    size="lg"
                    presence={presenceFor(step.status)}
                  />
                  {next ? <span className="mt-3 w-px flex-1 bg-border" aria-hidden="true" /> : null}
                </div>
                <div className="min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {index + 1} of {view.steps.length}
                    </p>
                    <h3 className="mt-1 text-base font-medium text-foreground">{step.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{step.agentName}</p>
                  </div>
                  <StatusBadge status={step.status} />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {step.attemptCount > 0 ? `Attempt ${step.attemptCount}` : "Not started"}
                  {step.durationMs !== null ? ` · ${formatDuration(step.durationMs)}` : ""}
                </p>
                {step.errorMessage ? (
                  <p className="mt-3 text-sm leading-6 text-coral">{step.errorMessage}</p>
                ) : null}
                {step.toolActivity.length > 0 || step.responseText ? (
                  <details className="mt-4">
                    <summary className="cursor-pointer text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      Execution detail
                    </summary>
                    {step.toolActivity.length > 0 ? (
                      <ul className="mt-3 flex flex-col gap-1.5">
                        {step.toolActivity.map((call) => (
                          <li key={call.id} className="text-xs text-mist">
                            <span className="font-medium text-foreground">{call.name}</span>
                            <span className="text-muted-foreground">
                              {" "}
                              · {call.status} · {call.durationMs}ms
                            </span>
                            {call.errorMessage ? (
                              <span className="text-coral"> · {call.errorMessage}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {step.responseText ? (
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-sm leading-6 text-mist">
                        {step.responseText}
                      </pre>
                    ) : null}
                  </details>
                ) : null}
                {next ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Hands this on to {next.agentName}.
                  </p>
                ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {consolidated ? (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Consolidated plan</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              The shared result. Facts, recommendations, assumptions and missing information stay distinct. Nothing here assigns a person or sends a message.
            </p>
          </div>
          <ArtifactView
            type={consolidated.artifactType}
            payload={consolidated.payload}
            agentName={consolidated.contributingAgentName}
            agentDefinitionId={consolidated.contributingAgentId}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">What each agent prepared</h2>
        {supporting.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Each agent’s artifact appears here when that step finishes.
          </p>
        ) : (
          <div className="grid gap-4">
            {supporting.map((artifact) => (
              <ArtifactView
                key={artifact.id}
                type={artifact.artifactType}
                payload={artifact.payload}
                agentName={artifact.contributingAgentName}
                agentDefinitionId={artifact.contributingAgentId}
              />
            ))}
          </div>
        )}
      </section>

      <Separator />

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Proposed work</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            Proposals only. These are not tasks in the club’s work list, and nobody
            has been assigned.
          </p>
        </div>
        {view.workItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">No proposed work items yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {view.workItems.map((item) => (
              <li key={item.id} className="rounded-2xl border border-dashed border-sand/50 bg-card px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                  <StatusBadge status="proposed" />
                </div>
                <p className="mt-2 text-sm leading-6 text-mist">{item.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {item.suggestedPersonName
                    ? `Suggested person: ${item.suggestedPersonName}`
                    : "No person suggested"}
                  {item.suggestedAgentName ? ` · Suggested agent: ${item.suggestedAgentName}` : ""}
                  {" · Not committed"}
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.rationale}</p>
                {item.dependencies.length > 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Depends on: {item.dependencies.join(", ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function presenceFor(
  status: CollaborationStepStatus | undefined,
): "idle" | "thinking" | "working" | "completed" | "error" {
  if (status === "failed") {
    return "error";
  }

  if (status === "completed") {
    return "completed";
  }

  if (status === "running") {
    return "working";
  }

  return "idle";
}

function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }

  return `${Math.round(ms / 100) / 10}s`;
}
