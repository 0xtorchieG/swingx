import type { OrganizationalAgentDefinitionId } from "../organizational/catalog";
import type { CollaborationArtifactType } from "@/types/collaboration";
import type { CollaborationArtifactPayload } from "./schemas";
import {
  communicationsDraftSchema,
  consolidatedPlanSchema,
  eventPlanSchema,
  organizationalBriefSchema,
  type CommunicationsDraft,
  type ConsolidatedPlan,
  type EventPlan,
  type OrganizationalBrief,
} from "./schemas";

export const INTRODUCTORY_ROWING_DAY_WORKFLOW_ID = "introductory-rowing-day";

export const DEFAULT_ROWING_DAY_OBJECTIVE =
  "Help us organize an introductory rowing day for 20 prospective members.";

export type CollaborationWorkflowId = typeof INTRODUCTORY_ROWING_DAY_WORKFLOW_ID;

export type CollaborationStepKey =
  | "coordinator-brief"
  | "event-plan"
  | "communications-draft"
  | "coordinator-synthesis";

export interface CollaborationStepDefinition {
  key: CollaborationStepKey;
  title: string;
  agentId: OrganizationalAgentDefinitionId;
  primaryArtifactType: CollaborationArtifactType;
  extraArtifactTypes?: CollaborationArtifactType[];
}

export interface CollaborationWorkflowDefinition {
  id: CollaborationWorkflowId;
  title: string;
  description: string;
  participatingAgentIds: OrganizationalAgentDefinitionId[];
  steps: CollaborationStepDefinition[];
}

export const INTRODUCTORY_ROWING_DAY_WORKFLOW: CollaborationWorkflowDefinition = {
  id: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
  title: "Introductory rowing day",
  description:
    "The Organization Coordinator, Event Planner and Communications Agent develop one coherent event plan. Humans remain in control of decisions and commitments.",
  participatingAgentIds: [
    "organization-coordinator",
    "event-planner",
    "communications-agent",
  ],
  steps: [
    {
      key: "coordinator-brief",
      title: "Organization Coordinator prepares the brief",
      agentId: "organization-coordinator",
      primaryArtifactType: "organizational_brief",
    },
    {
      key: "event-plan",
      title: "Event Planner drafts the event plan",
      agentId: "event-planner",
      primaryArtifactType: "event_plan",
      extraArtifactTypes: ["responsibility_proposals"],
    },
    {
      key: "communications-draft",
      title: "Communications Agent drafts the invitation",
      agentId: "communications-agent",
      primaryArtifactType: "communications_draft",
    },
    {
      key: "coordinator-synthesis",
      title: "Organization Coordinator synthesizes the plan",
      agentId: "organization-coordinator",
      primaryArtifactType: "consolidated_plan",
    },
  ],
};

export const COLLABORATION_WORKFLOWS: Record<
  CollaborationWorkflowId,
  CollaborationWorkflowDefinition
> = {
  [INTRODUCTORY_ROWING_DAY_WORKFLOW_ID]: INTRODUCTORY_ROWING_DAY_WORKFLOW,
};

export function requireWorkflow(
  workflowId: string,
): CollaborationWorkflowDefinition {
  const workflow =
    COLLABORATION_WORKFLOWS[workflowId as CollaborationWorkflowId];

  if (!workflow) {
    throw new Error(`Unknown collaboration workflow: ${workflowId}`);
  }

  return workflow;
}

const JSON_OUTPUT_CONTRACT = `
Return ONLY a single JSON object. Do not wrap it in markdown unless necessary. Do not include commentary outside the JSON.
Use tools first to gather verified organizational facts. Never invent members, dates, venues, fees, contact details or booking links.
Every array may be empty if the tools did not support a claim.
Distinguish facts, recommendations/proposals and assumptions.
Work items, if present, MUST have status "proposed". You must not create, assign or complete real tasks.`;

export function buildStepPrompt(params: {
  workflow: CollaborationWorkflowDefinition;
  step: CollaborationStepDefinition;
  objective: string;
  initiativeTitle: string | null;
  priorArtifacts: Array<{
    artifactType: CollaborationArtifactType;
    contributingAgentId: string;
    payload: Record<string, unknown>;
  }>;
}): string {
  const prior =
    params.priorArtifacts.length === 0
      ? "None yet. You are the first contributor."
      : params.priorArtifacts
          .map(
            (artifact) =>
              `### ${artifact.artifactType} (from ${artifact.contributingAgentId})\n${JSON.stringify(artifact.payload, null, 2)}`,
          )
          .join("\n\n");

  const initiativeLine = params.initiativeTitle
    ? `Linked initiative (if tools confirm it): ${params.initiativeTitle}`
    : "No initiative was pre-linked. Discover the relevant goal and initiative through tools if they exist.";

  return [
    `Shared organizational objective:\n${params.objective}`,
    initiativeLine,
    `Collaboration workflow: ${params.workflow.title}. You are contributing only this step: ${params.step.title}.`,
    "The orchestration layer will hand work to the next agent. Do not attempt to invoke, command or simulate another agent.",
    `Prior shared artifacts:\n${prior}`,
    stepInstructions(params.step.key),
    JSON_OUTPUT_CONTRACT,
    `Required JSON shape:\n${stepJsonShape(params.step.key)}`,
  ].join("\n\n");
}

function stepInstructions(stepKey: CollaborationStepKey): string {
  switch (stepKey) {
    case "coordinator-brief":
      return `Your job: retrieve the relevant organizational objective and initiative, understand the current situation, identify relevant groups, roles, expertise, people and connections, and identify missing information and coordination risks. Produce a structured event brief for the Event Planner. Distinguish verified facts from recommendations and assumptions.`;
    case "event-plan":
      return `Your job: develop a practical event outline, identify required responsibilities, suggest suitable members for each responsibility using actual organizational information, consider recorded availability without treating weekly windows as confirmed event attendance, identify missing event information, and produce a structured event plan plus proposed work items. No assignments or commitments.`;
    case "communications-draft":
      return `Your job: identify appropriate internal reviewers, identify the eventual public audience only where organizational information supports it, draft an invitation consistent with the proposed plan, highlight missing information, explain audience selection, and clearly identify the message as a draft. Do not invent dates, venues, fees, contact details or booking links.`;
    case "coordinator-synthesis":
      return `Your job: synthesize the specialists' contributions into one consolidated result. Preserve useful contributions from both specialists rather than merely summarizing them. Include: objective and organizational context; event proposal; suggested responsibilities and people; communications draft; outstanding decisions; missing information; recommended next steps; a clear distinction between facts, proposals and assumptions; and proposed work items with status "proposed".`;
  }
}

function stepJsonShape(stepKey: CollaborationStepKey): string {
  switch (stepKey) {
    case "coordinator-brief":
      return `{
  "artifactType": "organizational_brief",
  "objective": string,
  "organizationalContext": {
    "goal": string | null,
    "initiative": string | null,
    "relevantGroups": string[],
    "relevantRoles": string[],
    "relevantPeople": [{ "name": string, "why": string }],
    "connections": string[]
  },
  "coordinationRisks": string[],
  "missingInformation": string[],
  "facts": string[],
  "recommendations": string[],
  "assumptions": string[],
  "briefForEventPlanner": string
}`;
    case "event-plan":
      return `{
  "artifactType": "event_plan",
  "outline": {
    "title": string,
    "purpose": string,
    "format": string,
    "capacity": string,
    "suggestedTiming": string,
    "suggestedVenueApproach": string,
    "safetyConsiderations": string[]
  },
  "responsibilities": [{
    "role": string,
    "description": string,
    "suggestedPerson": string | null,
    "rationale": string,
    "availabilityNote": string | null
  }],
  "missingEventInformation": string[],
  "facts": string[],
  "proposals": string[],
  "assumptions": string[],
  "proposedWorkItems": [{
    "title": string,
    "description": string,
    "suggestedPerson": string | null,
    "suggestedAgent": "organization-coordinator" | "event-planner" | "communications-agent" | null,
    "rationale": string,
    "dependencies": string[],
    "status": "proposed"
  }]
}`;
    case "communications-draft":
      return `{
  "artifactType": "communications_draft",
  "isDraft": true,
  "internalReviewers": [{ "name": string, "why": string }],
  "publicAudience": {
    "description": string,
    "supportedByOrganizationalInformation": boolean
  },
  "audienceRationale": string,
  "invitationDraft": string,
  "missingInformation": string[],
  "inventedDetailsAvoided": string[],
  "facts": string[],
  "proposals": string[],
  "assumptions": string[]
}`;
    case "coordinator-synthesis":
      return `{
  "artifactType": "consolidated_plan",
  "objectiveAndContext": string,
  "eventProposal": string,
  "suggestedResponsibilities": [{
    "role": string,
    "description": string,
    "suggestedPerson": string | null,
    "rationale": string,
    "availabilityNote": string | null
  }],
  "communicationsDraft": string,
  "outstandingDecisions": string[],
  "missingInformation": string[],
  "recommendedNextSteps": string[],
  "facts": string[],
  "proposals": string[],
  "assumptions": string[],
  "specialistContributionsPreserved": {
    "coordinator": string,
    "eventPlanner": string,
    "communications": string
  },
  "proposedWorkItems": [{
    "title": string,
    "description": string,
    "suggestedPerson": string | null,
    "suggestedAgent": "organization-coordinator" | "event-planner" | "communications-agent" | null,
    "rationale": string,
    "dependencies": string[],
    "status": "proposed"
  }]
}`;
  }
}

export function parsePrimaryArtifact(
  stepKey: CollaborationStepKey,
  payload: unknown,
): CollaborationArtifactPayload {
  switch (stepKey) {
    case "coordinator-brief":
      return organizationalBriefSchema.parse(payload);
    case "event-plan":
      return eventPlanSchema.parse(payload);
    case "communications-draft":
      return communicationsDraftSchema.parse(payload);
    case "coordinator-synthesis":
      return consolidatedPlanSchema.parse(payload);
  }
}

export function extraArtifactsFromPrimary(
  stepKey: CollaborationStepKey,
  primary: CollaborationArtifactPayload,
): Array<{
  artifactType: CollaborationArtifactType;
  payload: CollaborationArtifactPayload;
}> {
  if (stepKey !== "event-plan") {
    return [];
  }

  const plan = primary as EventPlan;
  return [
    {
      artifactType: "responsibility_proposals",
      payload: {
        artifactType: "responsibility_proposals",
        responsibilities: plan.responsibilities,
        note: "Proposals only. Nobody has been assigned or has accepted a responsibility.",
      },
    },
  ];
}

export function workItemsFromArtifact(
  payload: CollaborationArtifactPayload,
): Array<{
  title: string;
  description: string;
  suggestedPersonName: string | null;
  suggestedAgentDefinitionId: OrganizationalAgentDefinitionId | null;
  rationale: string;
  dependencies: string[];
}> {
  if (
    payload.artifactType !== "event_plan" &&
    payload.artifactType !== "consolidated_plan"
  ) {
    return [];
  }

  return payload.proposedWorkItems.map((item) => ({
    title: item.title,
    description: item.description,
    suggestedPersonName: item.suggestedPerson,
    suggestedAgentDefinitionId: item.suggestedAgent,
    rationale: item.rationale,
    dependencies: item.dependencies,
  }));
}

export function asOrganizationalBrief(
  payload: Record<string, unknown> | null,
): OrganizationalBrief | null {
  if (!payload) {
    return null;
  }
  const parsed = organizationalBriefSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}

export function asEventPlan(
  payload: Record<string, unknown> | null,
): EventPlan | null {
  if (!payload) {
    return null;
  }
  const parsed = eventPlanSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}

export function asCommunicationsDraft(
  payload: Record<string, unknown> | null,
): CommunicationsDraft | null {
  if (!payload) {
    return null;
  }
  const parsed = communicationsDraftSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}

export function asConsolidatedPlan(
  payload: Record<string, unknown> | null,
): ConsolidatedPlan | null {
  if (!payload) {
    return null;
  }
  const parsed = consolidatedPlanSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}
