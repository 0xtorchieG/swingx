"use client";

import { useMemo, useState } from "react";
import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(
    initialAgentId,
  );
  const selected = useMemo(
    () => agents.find((agent) => agent.agentId === selectedAgentId) ?? agents[0] ?? null,
    [agents, selectedAgentId],
  );

  if (!selected) {
    return (
      <p className="text-sm text-muted-foreground">
        No organizational agents are registered in this demo organization yet.
      </p>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <nav className="panel rounded-[28px] p-4" aria-label="Organizational agents">
        <p className="px-2 text-[11px] uppercase tracking-[0.2em] text-sand">Participants</p>
        <ScrollArea className="mt-3 max-h-[70vh]">
          <ul className="flex flex-col gap-1 pr-3">
            {agents.map((agent) => {
              const active = agent.agentId === selected.agentId;

              return (
                <li key={agent.agentId}>
                  <button
                    type="button"
                    onClick={() => setSelectedAgentId(agent.agentId)}
                    className={`flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left focus-visible:ring-3 focus-visible:ring-ring/50 ${
                      active ? "bg-secondary text-foreground" : "text-mist hover:bg-muted hover:text-foreground"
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
                      <span className="block text-sm font-medium">{agent.name}</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                        {agent.purpose}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      </nav>
      <AgentDetail
        agent={selected}
        recentRuns={runsByAgentId[selected.agentId] ?? []}
        suggestedPrompt={selected.suggestedPrompt}
      />
    </div>
  );
}
