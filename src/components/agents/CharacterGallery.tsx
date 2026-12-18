"use client";

import { AgentCharacter, type AgentCharacterId, type AgentPresence } from "@/components/agents/characters/agent-character";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const CAST: Array<{
  id: AgentCharacterId;
  name: string;
  personality: string;
}> = [
  {
    id: "coordinator",
    name: "Organization Coordinator",
    personality: "Calm and observant. A balanced silhouette in deep teal.",
  },
  {
    id: "planner",
    name: "Event Planner",
    personality: "Energetic and practical. A slightly tipped form with a coral accent.",
  },
  {
    id: "communications",
    name: "Communications Agent",
    personality: "Friendly and social. A softer shape with a lavender accent.",
  },
];

const STATES: AgentPresence[] = ["idle", "thinking", "working", "completed", "error"];

export function CharacterGallery() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Character studies</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Agent characters</DialogTitle>
          <DialogDescription>
            One family of participants. Shape and color tell them apart at a glance,
            including in the network.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-3">
          {CAST.map((agent) => (
            <article key={agent.id} className="rounded-2xl border border-border bg-secondary/40 p-4">
              <AgentCharacter character={agent.id} size="hero" className="mx-auto" />
              <h3 className="mt-2 text-sm font-medium">{agent.name}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{agent.personality}</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {STATES.map((presence) => (
                  <li key={presence} className="flex flex-col items-center gap-1">
                    <AgentCharacter character={agent.id} presence={presence} size="sm" />
                    <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {presence}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
