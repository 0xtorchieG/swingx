"use client";

import { useMemo, useState } from "react";
import { presentationFor, sortByWorkflow } from "@/components/agents/agent-presentation";
import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import type { AgentParticipant, AgentRunSummary } from "@/types/organizational-context";
import { AgentDetail } from "./AgentDetail";

export function AgentsView({
  agents,
  runsByAgentId,
  initialAgentId = null,
}: {
  agents: AgentParticipant[];
  runsByAgentId: Record<string, AgentRunSummary[]>;
  initialAgentId?: string | null;
}) {
  const ordered = useMemo(() => sortByWorkflow(agents), [agents]);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(
    initialAgentId,
  );
  const selected = useMemo(
    () => ordered.find((agent) => agent.agentId === selectedAgentId) ?? ordered[0] ?? null,
    [ordered, selectedAgentId],
  );

  if (!selected) {
    return (
      <p className="text-sm text-muted-foreground">
        No agents are part of this organization yet.
      </p>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Agents" className="flex flex-col gap-1 sm:flex-row sm:overflow-x-auto lg:flex-col lg:overflow-visible">
        {ordered.map((agent) => {
          const active = agent.agentId === selected.agentId;
          const voice = presentationFor(agent);

          return (
            <button
              key={agent.agentId}
              type="button"
              onClick={() => setSelectedAgentId(agent.agentId)}
              aria-current={active ? "true" : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-left focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-w-56 lg:min-w-0 ${
                active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <AgentCharacter
                character={resolveAgentCharacter({
                  definitionId: agent.definitionId,
                  name: agent.name,
                })}
                size="md"
              />
              <span>
                <span className="block text-sm font-medium text-foreground">{voice.shortName}</span>
                <span className="mt-1 block text-xs leading-5">{voice.teamLine}</span>
              </span>
            </button>
          );
        })}
      </nav>
      <AgentDetail
        agent={selected}
        recentRuns={runsByAgentId[selected.agentId] ?? []}
        suggestedPrompt={selected.suggestedPrompt}
      />
    </div>
  );
}
