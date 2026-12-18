import type { InteractionPairKind } from "@/types/interaction-history";

export const INTERACTION_STYLE: Record<
  InteractionPairKind,
  { color: string; dashed: boolean; width: number; label: string }
> = {
  "human-human": {
    color: "#9fd4cc",
    dashed: true,
    width: 2.2,
    label: "People together",
  },
  "human-agent": {
    color: "#e3b1a2",
    dashed: true,
    width: 2.4,
    label: "People & agents",
  },
  "agent-agent": {
    color: "#d4c09a",
    dashed: true,
    width: 2.6,
    label: "Agents together",
  },
};

export const INTERACTION_KIND_FILTERS: Array<{
  id: "all" | InteractionPairKind;
  label: string;
}> = [
  { id: "all", label: "All shared work" },
  { id: "human-human", label: "People together" },
  { id: "human-agent", label: "People & agents" },
  { id: "agent-agent", label: "Agents together" },
];
