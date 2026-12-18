"use client";

import type { AgentParticipant, AgentRunSummary } from "@/types/organizational-context";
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
  return (
    <aside
      className="panel flex h-full flex-col gap-5 overflow-y-auto rounded-[28px] p-6"
      aria-label={`${agent.name} details`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-sand">Agent</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{agent.name}</h2>
          <p className="mt-1 text-sm text-mist">
            <span
              className={`mr-2 inline-block size-1.5 rotate-45 ${
                agent.status === "active" ? "bg-sand" : "bg-coral"
              }`}
              aria-hidden="true"
            />
            {agent.status} · organizational participant
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-line px-3 py-1 text-xs text-mist hover:text-foam"
          >
            Clear
          </button>
        ) : null}
      </div>

      {agent.purpose ? <p className="text-sm leading-6 text-mist">{agent.purpose}</p> : null}
      {agent.description && agent.description !== agent.purpose ? (
        <p className="text-sm leading-6 text-muted">{agent.description}</p>
      ) : null}

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Capabilities</h3>
        <ul className="mt-2 flex flex-col gap-1.5">
          {agent.capabilities.map((capability) => (
            <li key={capability} className="text-sm leading-6 text-foam">
              {capability}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Tool categories</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {agent.toolCategories.map((category) => (
            <span
              key={category}
              className="rounded-full border border-line px-2.5 py-1 text-xs text-mist"
            >
              {category}
            </span>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Recent executions</h3>
        {recentRuns.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No executions recorded yet.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {recentRuns.map((run) => (
              <li key={run.id} className="text-sm text-mist">
                <span className="text-foam">{run.status}</span>
                {run.toolName ? <span> · {run.toolName}</span> : null}
                {run.errorMessage ? (
                  <span className="text-coral"> · {run.errorMessage}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-xs uppercase tracking-[0.18em] text-muted">Ask this agent</h3>
        <AgentInvoke definitionId={agent.definitionId} suggestedPrompt={suggestedPrompt} />
      </section>
    </aside>
  );
}
