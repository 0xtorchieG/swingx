import type { AgentParticipant } from "@/types/organizational-context";

export const AGENT_WORKFLOW_ORDER = [
  "organization-coordinator",
  "event-planner",
  "communications-agent",
] as const;

export interface CapabilityGroup {
  title: string;
  body: string;
}

export interface AgentPresentation {
  shortName: string;
  voice: string;
  summary: string;
  teamLine: string;
  askTitle: string;
  askPrompt: string;
  askAction: string;
  groups: CapabilityGroup[];
}

const PRESENTATIONS: Record<string, AgentPresentation> = {
  "organization-coordinator": {
    shortName: "Organization Coordinator",
    voice: "Keeps the whole organization in view.",
    summary:
      "Understands the organization and brings the right people and capabilities together.",
    teamLine: "Starts from the organization as it is.",
    askTitle: "Ask the Coordinator",
    askPrompt: "What would you like to understand?",
    askAction: "Ask the Coordinator",
    groups: [
      {
        title: "See the organization",
        body: "Read structure, members, groups, goals and how people are connected.",
      },
      {
        title: "Find who can help",
        body: "Match people and capabilities to the objective, and name the gaps.",
      },
      {
        title: "Bring a specialist in",
        body: "Recommend the planner or communications agent. They stay independent.",
      },
    ],
  },
  "event-planner": {
    shortName: "Event Planner",
    voice: "Turns a goal into a plan people can run.",
    summary: "Turns an objective into a practical, people-aware plan.",
    teamLine: "Plans with the people who are actually here.",
    askTitle: "Ask the Event Planner",
    askPrompt: "What would you like to plan?",
    askAction: "Ask the Event Planner",
    groups: [
      {
        title: "Shape the plan",
        body: "Turn the objective and its constraints into a practical outline.",
      },
      {
        title: "Name who could help",
        body: "Suggest people from skills, groups and availability. Nothing is assigned.",
      },
      {
        title: "Surface what is missing",
        body: "Call out gaps, risks and introductions that would help.",
      },
    ],
  },
  "communications-agent": {
    shortName: "Communications",
    voice: "The voice of the organization.",
    summary: "Helps the right people hear the right message.",
    teamLine: "Reaches the right people with the right message.",
    askTitle: "Ask Communications",
    askPrompt: "What would you like help communicating?",
    askAction: "Ask Communications",
    groups: [
      {
        title: "Find the audience",
        body: "Identify relevant people and groups.",
      },
      {
        title: "Shape the message",
        body: "Draft invitations, updates and coordination messages.",
      },
      {
        title: "Adapt the tone",
        body: "Communicate appropriately with different audiences.",
      },
    ],
  },
};

export function presentationFor(agent: Pick<AgentParticipant, "definitionId" | "name">): AgentPresentation {
  const known = PRESENTATIONS[agent.definitionId];
  if (known) {
    return known;
  }

  return {
    shortName: agent.name,
    voice: "A participant in this organization.",
    summary: "Helps with work the organization has already described.",
    teamLine: "Contributes alongside the rest of the team.",
    askTitle: `Ask ${agent.name}`,
    askPrompt: "What would you like help with?",
    askAction: `Ask ${agent.name}`,
    groups: [],
  };
}

export function sortByWorkflow<T extends { definitionId: string }>(items: T[]): T[] {
  return [...items].sort(
    (left, right) => workflowRank(left.definitionId) - workflowRank(right.definitionId),
  );
}

function workflowRank(definitionId: string): number {
  const index = AGENT_WORKFLOW_ORDER.indexOf(
    definitionId as (typeof AGENT_WORKFLOW_ORDER)[number],
  );
  return index === -1 ? AGENT_WORKFLOW_ORDER.length : index;
}
