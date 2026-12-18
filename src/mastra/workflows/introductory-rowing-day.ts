import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import {
  INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
  type CollaborationStepKey,
} from "@/agents/collaboration/workflow";
import {
  communicationsDraftSchema,
  consolidatedPlanSchema,
  eventPlanSchema,
  organizationalBriefSchema,
} from "@/agents/collaboration/schemas";
import type { OrganizationalAgentDefinitionId } from "@/agents/organizational/catalog";
import {
  SWINGX_EXECUTE_AGENT_KEY,
  readRequestContextValue,
  type SwingxExecuteAgent,
} from "../context";

const STEP_AGENTS: Record<CollaborationStepKey, OrganizationalAgentDefinitionId> = {
  "coordinator-brief": "organization-coordinator",
  "event-plan": "event-planner",
  "communications-draft": "communications-agent",
  "coordinator-synthesis": "organization-coordinator",
};

const STEP_SCHEMAS = {
  "coordinator-brief": organizationalBriefSchema,
  "event-plan": eventPlanSchema,
  "communications-draft": communicationsDraftSchema,
  "coordinator-synthesis": consolidatedPlanSchema,
} as const;

const stepKeySchema = z.enum([
  "coordinator-brief",
  "event-plan",
  "communications-draft",
  "coordinator-synthesis",
]);

const agentExecutionResultSchema = z.object({
  executionId: z.string(),
  agentId: z.string(),
  status: z.enum(["pending", "running", "completed", "failed", "cancelled"]),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
  response: z.string().nullable(),
  output: z.unknown().nullable(),
  toolCalls: z.array(z.unknown()),
  error: z.unknown().nullable(),
  provider: z.string(),
  model: z.string(),
  usage: z.unknown().nullable(),
  iterations: z.number(),
  purposeAlignment: z
    .object({
      outcome: z.enum(["aligned", "adjacent", "out_of_scope", "unclear"]),
      explanation: z.string(),
      alternative: z.string().nullable(),
    })
    .nullable()
    .optional(),
});

export const collaborationWorkflowInputSchema = z.object({
  stepKey: stepKeySchema,
  prompt: z.string().min(1),
  purposeSubject: z.string().optional(),
  organizationId: z.string().optional(),
  databaseAgentId: z.string().optional(),
  collaborationId: z.string().optional(),
  workflowId: z.string().optional(),
  result: agentExecutionResultSchema.nullable(),
});

export type CollaborationWorkflowInput = z.infer<typeof collaborationWorkflowInputSchema>;

function createCollaborationStep(stepKey: CollaborationStepKey) {
  return createStep({
    id: stepKey,
    inputSchema: collaborationWorkflowInputSchema,
    outputSchema: collaborationWorkflowInputSchema,
    execute: async ({ inputData, requestContext }) => {
      if (inputData.stepKey !== stepKey) {
        return inputData;
      }

      const executeAgent = readRequestContextValue<SwingxExecuteAgent>(
        requestContext,
        SWINGX_EXECUTE_AGENT_KEY,
      );

      if (!executeAgent) {
        throw new Error("SwingX executeAgent is missing from Mastra request context.");
      }

      const result = await executeAgent({
        agentId: STEP_AGENTS[stepKey],
        input: inputData.prompt,
        outputSchema: STEP_SCHEMAS[stepKey],
        context: {
          organizationId: inputData.organizationId,
          databaseAgentId: inputData.databaseAgentId,
          metadata: {
            collaborationId: inputData.collaborationId,
            stepKey,
            workflowId: inputData.workflowId,
            runtime: "mastra",
            purposeSubject: inputData.purposeSubject ?? inputData.prompt,
          },
        },
      });

      return {
        ...inputData,
        result,
      };
    },
  });
}

const coordinatorBriefStep = createCollaborationStep("coordinator-brief");
const eventPlanStep = createCollaborationStep("event-plan");
const communicationsDraftStep = createCollaborationStep("communications-draft");
const coordinatorSynthesisStep = createCollaborationStep("coordinator-synthesis");

export const introductoryRowingDayWorkflow = createWorkflow({
  id: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
  description:
    "Organization Coordinator, Event Planner and Communications Agent contribute sequentially to one event plan. Humans remain in control of decisions and commitments.",
  inputSchema: collaborationWorkflowInputSchema,
  outputSchema: collaborationWorkflowInputSchema,
})
  .then(coordinatorBriefStep)
  .then(eventPlanStep)
  .then(communicationsDraftStep)
  .then(coordinatorSynthesisStep)
  .commit();

export const COLLABORATION_WORKFLOW_STEP_IDS = [
  coordinatorBriefStep.id,
  eventPlanStep.id,
  communicationsDraftStep.id,
  coordinatorSynthesisStep.id,
] as const;
