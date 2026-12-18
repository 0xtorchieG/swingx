"use client";

import {
  AgentCharacter,
  type AgentCharacterId,
  type AgentCharacterSize,
  type AgentPresence,
} from "@/components/agents/characters/agent-character";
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
    personality: "Wide and steady, with a short cap and level eyes.",
  },
  {
    id: "planner",
    name: "Event Planner",
    personality: "Leaner, with a raised pennant and brighter eyes.",
  },
  {
    id: "communications",
    name: "Communications",
    personality: "Softer head, ears that stick out, and a small smile at rest.",
  },
];

const STATES: AgentPresence[] = ["idle", "thinking", "working", "completed", "error"];
const SIZES: AgentCharacterSize[] = ["sm", "md", "lg"];

export function CharacterGallery() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Character studies</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>The SwingX team</DialogTitle>
          <DialogDescription>
            Three characters, one family. Compare them at profile size, in the directory, and at 32px.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 sm:grid-cols-3">
          {CAST.map((agent) => (
            <article key={agent.id} className="flex flex-col gap-3 border-t border-border pt-4">
              <AgentCharacter character={agent.id} size="hero" />
              <h3 className="text-sm font-medium">{agent.name}</h3>
              <p className="text-sm leading-6 text-muted-foreground">{agent.personality}</p>
              <ul className="flex items-end gap-3">
                {SIZES.map((size) => (
                  <li key={size} className="flex flex-col items-center gap-1">
                    <AgentCharacter character={agent.id} size={size} />
                    <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {size === "sm" ? "32px" : size}
                    </span>
                  </li>
                ))}
              </ul>
              <ul className="flex flex-wrap gap-2">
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
