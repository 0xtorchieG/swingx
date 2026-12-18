"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  advanceCollaborationAction,
  retryCollaborationStepAction,
} from "@/app/collaborate/actions";
import type { CollaborationWorkspaceView } from "@/agents/collaboration/public";
import { StatusChip } from "./CollaborateHome";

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

  const working = pending || view.steps.some((step) => step.status === "running");
  const consolidated = view.artifacts.find(
    (artifact) => artifact.artifactType === "consolidated_plan",
  );

  return (
    <div className="flex flex-col gap-8">
      <section className="panel rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-sand">
              {view.workflowTitle}
            </p>
            <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight">
              {view.objective}
            </h2>
            {view.initiativeTitle ? (
              <p className="mt-2 text-sm text-mist">
                Linked initiative: {view.initiativeTitle}
              </p>
            ) : null}
          </div>
          <StatusChip status={view.status} />
        </div>

        <ol className="mt-6 flex flex-col gap-3 md:flex-row md:items-stretch">
          {view.participants.map((participant, index) => (
            <li key={participant.definitionId} className="flex flex-1 items-center gap-3">
              <div className="flex-1 rounded-2xl border border-line px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-medium text-foam">
                  <span className="size-2 rotate-45 bg-sand" aria-hidden="true" />
                  {participant.name}
                </p>
                <p className="mt-1 text-xs text-muted">Participant {index + 1}</p>
              </div>
              {index < view.participants.length - 1 ? (
                <span className="hidden text-sand md:inline" aria-hidden="true">
                  →
                </span>
              ) : null}
            </li>
          ))}
        </ol>

        {working ? (
          <p className="mt-5 text-sm text-muted" role="status">
            Agents are contributing in sequence. Earlier completed steps stay in
            this workspace.
          </p>
        ) : null}
        {error || view.errorMessage ? (
          <p className="mt-4 text-sm text-coral" role="alert">
            {error ?? view.errorMessage}
          </p>
        ) : null}
        {view.canRetry ? (
          <button
            type="button"
            onClick={retry}
            disabled={pending}
            className="mt-4 rounded-full border border-line bg-foam/10 px-4 py-2 text-sm text-foam hover:bg-foam/15 disabled:opacity-60"
          >
            {pending ? "Retrying…" : "Retry failed step"}
          </button>
        ) : null}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Execution</h2>
        <ol className="flex flex-col gap-4">
          {view.steps.map((step, index) => (
            <li key={step.id} className="panel rounded-[28px] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-muted">
                    Step {index + 1} · {step.agentName}
                  </p>
                  <h3 className="mt-1 text-base font-medium text-foam">{step.title}</h3>
                </div>
                <StatusChip status={step.status} />
              </div>
              <p className="mt-2 text-xs text-muted">
                {step.attemptCount > 0 ? `Attempt ${step.attemptCount}` : "Not started"}
                {step.durationMs !== null ? ` · ${formatDuration(step.durationMs)}` : ""}
                {step.agentRunId ? ` · run ${step.agentRunId.slice(0, 8)}` : ""}
              </p>
              {step.errorMessage ? (
                <p className="mt-3 text-sm leading-6 text-coral">{step.errorMessage}</p>
              ) : null}
              {step.toolActivity.length > 0 ? (
                <div className="mt-4">
                  <h4 className="text-xs uppercase tracking-[0.18em] text-muted">
                    Tool activity
                  </h4>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {step.toolActivity.map((call) => (
                      <li key={call.id} className="text-xs text-mist">
                        <span className="font-medium text-foam">{call.name}</span>
                        <span className="text-muted">
                          {" "}
                          · {call.status} · {call.durationMs}ms
                        </span>
                        {call.errorMessage ? (
                          <span className="text-coral"> · {call.errorMessage}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {step.responseText ? (
                <details className="mt-4">
                  <summary className="cursor-pointer text-xs uppercase tracking-[0.18em] text-muted">
                    Agent response
                  </summary>
                  <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-sm leading-6 text-mist">
                    {step.responseText}
                  </pre>
                </details>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Shared artifacts</h2>
        {view.artifacts.length === 0 ? (
          <p className="text-sm text-muted">
            Artifacts appear as each agent finishes a step.
          </p>
        ) : (
          <div className="grid gap-4">
            {view.artifacts.map((artifact) => (
              <article key={artifact.id} className="panel rounded-[28px] p-6">
                <p className="text-[11px] uppercase tracking-[0.16em] text-sand">
                  {artifact.label}
                </p>
                <p className="mt-1 text-sm text-mist">
                  {artifact.contributingAgentName}
                </p>
                <ArtifactBody payload={artifact.payload} type={artifact.artifactType} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Proposed work</h2>
        <p className="text-sm text-muted">
          These items are proposals only. They are not organizational tasks, and
          nobody has been assigned.
        </p>
        {view.workItems.length === 0 ? (
          <p className="text-sm text-muted">No proposed work items yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {view.workItems.map((item) => (
              <li key={item.id} className="panel rounded-2xl px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-foam">{item.title}</h3>
                  <span className="text-[11px] uppercase tracking-[0.16em] text-sand">
                    proposed
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-mist">{item.description}</p>
                <p className="mt-2 text-xs text-muted">
                  {item.suggestedPersonName
                    ? `Suggested person: ${item.suggestedPersonName}`
                    : "No person suggested"}
                  {item.suggestedAgentName
                    ? ` · Suggested agent: ${item.suggestedAgentName}`
                    : ""}
                </p>
                <p className="mt-2 text-sm leading-6 text-muted">{item.rationale}</p>
                {item.dependencies.length > 0 ? (
                  <p className="mt-2 text-xs text-muted">
                    Depends on: {item.dependencies.join(", ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {consolidated ? (
        <section className="panel rounded-[28px] p-6 sm:p-8">
          <p className="text-[11px] uppercase tracking-[0.18em] text-teal">
            Consolidated result
          </p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">
            One event plan, three contributions
          </h2>
          <ArtifactBody
            payload={consolidated.payload}
            type="consolidated_plan"
          />
        </section>
      ) : null}
    </div>
  );
}

function ArtifactBody({
  payload,
  type,
}: {
  payload: Record<string, unknown>;
  type: string;
}) {
  const facts = asStringArray(payload.facts);
  const proposals = asStringArray(payload.proposals ?? payload.recommendations);
  const assumptions = asStringArray(payload.assumptions);
  const missing = asStringArray(
    payload.missingInformation ?? payload.missingEventInformation,
  );

  return (
    <div className="mt-4 flex flex-col gap-4 text-sm leading-6 text-mist">
      {typeof payload.briefForEventPlanner === "string" ? (
        <p>{payload.briefForEventPlanner}</p>
      ) : null}
      {typeof payload.eventProposal === "string" ? (
        <p>{payload.eventProposal}</p>
      ) : null}
      {typeof payload.invitationDraft === "string" ? (
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-sand">Draft invitation</p>
          <p className="mt-2 whitespace-pre-wrap">{payload.invitationDraft}</p>
        </div>
      ) : null}
      {typeof payload.communicationsDraft === "string" ? (
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-sand">
            Communications draft
          </p>
          <p className="mt-2 whitespace-pre-wrap">{payload.communicationsDraft}</p>
        </div>
      ) : null}
      {type === "consolidated_plan" &&
      payload.specialistContributionsPreserved &&
      typeof payload.specialistContributionsPreserved === "object" ? (
        <div className="grid gap-3 md:grid-cols-3">
          {Object.entries(
            payload.specialistContributionsPreserved as Record<string, unknown>,
          ).map(([key, value]) => (
            <div key={key} className="rounded-2xl border border-line px-4 py-3">
              <p className="text-xs uppercase tracking-[0.16em] text-muted">{key}</p>
              <p className="mt-2 text-sm leading-6 text-mist">
                {typeof value === "string" ? value : ""}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      <FactList title="Verified facts" items={facts} />
      <FactList title="Proposals" items={proposals} />
      <FactList title="Assumptions" items={assumptions} />
      <FactList title="Missing information" items={missing} />
      {asStringArray(payload.outstandingDecisions).length > 0 ? (
        <FactList
          title="Outstanding decisions"
          items={asStringArray(payload.outstandingDecisions)}
        />
      ) : null}
      {asStringArray(payload.recommendedNextSteps).length > 0 ? (
        <FactList
          title="Recommended next steps"
          items={asStringArray(payload.recommendedNextSteps)}
        />
      ) : null}
    </div>
  );
}

function FactList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.16em] text-muted">{title}</p>
      <ul className="mt-2 flex flex-col gap-1">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }

  return `${Math.round(ms / 100) / 10}s`;
}
