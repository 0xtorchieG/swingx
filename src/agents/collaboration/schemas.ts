import { z } from "zod";
import { ORGANIZATIONAL_AGENT_DEFINITION_IDS } from "../organizational/catalog";
import type { CollaborationArtifactType } from "@/types/collaboration";

const agentIdSchema = z.enum(ORGANIZATIONAL_AGENT_DEFINITION_IDS);

export const proposedWorkItemSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  suggestedPerson: z.string().nullable(),
  suggestedAgent: agentIdSchema.nullable(),
  rationale: z.string().min(1),
  dependencies: z.array(z.string()),
  status: z.literal("proposed"),
});

export type ProposedWorkItem = z.infer<typeof proposedWorkItemSchema>;

const relevantPersonSchema = z.object({
  name: z.string().min(1),
  why: z.string().min(1),
});

export const organizationalBriefSchema = z.object({
  artifactType: z.literal("organizational_brief"),
  objective: z.string().min(1),
  organizationalContext: z.object({
    goal: z.string().nullable(),
    initiative: z.string().nullable(),
    relevantGroups: z.array(z.string()),
    relevantRoles: z.array(z.string()),
    relevantPeople: z.array(relevantPersonSchema),
    connections: z.array(z.string()),
  }),
  coordinationRisks: z.array(z.string()),
  missingInformation: z.array(z.string()),
  facts: z.array(z.string()),
  recommendations: z.array(z.string()),
  assumptions: z.array(z.string()),
  briefForEventPlanner: z.string().min(1),
});

export type OrganizationalBrief = z.infer<typeof organizationalBriefSchema>;

const responsibilitySchema = z.object({
  role: z.string().min(1),
  description: z.string().min(1),
  suggestedPerson: z.string().nullable(),
  rationale: z.string().min(1),
  availabilityNote: z.string().nullable(),
});

export const eventPlanSchema = z.object({
  artifactType: z.literal("event_plan"),
  outline: z.object({
    title: z.string().min(1),
    purpose: z.string().min(1),
    format: z.string().min(1),
    capacity: z.string().min(1),
    suggestedTiming: z.string().min(1),
    suggestedVenueApproach: z.string().min(1),
    safetyConsiderations: z.array(z.string()),
  }),
  responsibilities: z.array(responsibilitySchema),
  missingEventInformation: z.array(z.string()),
  facts: z.array(z.string()),
  proposals: z.array(z.string()),
  assumptions: z.array(z.string()),
  proposedWorkItems: z.array(proposedWorkItemSchema),
});

export type EventPlan = z.infer<typeof eventPlanSchema>;

export const responsibilityProposalsSchema = z.object({
  artifactType: z.literal("responsibility_proposals"),
  responsibilities: z.array(responsibilitySchema),
  note: z.string(),
});

export type ResponsibilityProposals = z.infer<typeof responsibilityProposalsSchema>;

export const communicationsDraftSchema = z.object({
  artifactType: z.literal("communications_draft"),
  isDraft: z.literal(true),
  internalReviewers: z.array(relevantPersonSchema),
  publicAudience: z.object({
    description: z.string().min(1),
    supportedByOrganizationalInformation: z.boolean(),
  }),
  audienceRationale: z.string().min(1),
  invitationDraft: z.string().min(1),
  missingInformation: z.array(z.string()),
  inventedDetailsAvoided: z.array(z.string()),
  facts: z.array(z.string()),
  proposals: z.array(z.string()),
  assumptions: z.array(z.string()),
});

export type CommunicationsDraft = z.infer<typeof communicationsDraftSchema>;

export const consolidatedPlanSchema = z.object({
  artifactType: z.literal("consolidated_plan"),
  objectiveAndContext: z.string().min(1),
  eventProposal: z.string().min(1),
  suggestedResponsibilities: z.array(responsibilitySchema),
  communicationsDraft: z.string().min(1),
  outstandingDecisions: z.array(z.string()),
  missingInformation: z.array(z.string()),
  recommendedNextSteps: z.array(z.string()),
  facts: z.array(z.string()),
  proposals: z.array(z.string()),
  assumptions: z.array(z.string()),
  specialistContributionsPreserved: z.object({
    coordinator: z.string().min(1),
    eventPlanner: z.string().min(1),
    communications: z.string().min(1),
  }),
  proposedWorkItems: z.array(proposedWorkItemSchema),
});

export type ConsolidatedPlan = z.infer<typeof consolidatedPlanSchema>;

export type CollaborationArtifactPayload =
  | OrganizationalBrief
  | EventPlan
  | ResponsibilityProposals
  | CommunicationsDraft
  | ConsolidatedPlan;

export const ARTIFACT_SCHEMAS = {
  organizational_brief: organizationalBriefSchema,
  event_plan: eventPlanSchema,
  responsibility_proposals: responsibilityProposalsSchema,
  communications_draft: communicationsDraftSchema,
  consolidated_plan: consolidatedPlanSchema,
} as const satisfies Record<
  CollaborationArtifactType,
  z.ZodType<CollaborationArtifactPayload>
>;
