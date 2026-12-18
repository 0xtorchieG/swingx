import { z } from "zod";

export const purposeOutcomeSchema = z.enum([
  "aligned",
  "adjacent",
  "out_of_scope",
  "unclear",
]);

export type PurposeOutcome = z.infer<typeof purposeOutcomeSchema>;

export const purposeAssessmentSchema = z.object({
  outcome: purposeOutcomeSchema,
  explanation: z.string().min(1),
  supportingGoals: z.array(z.string()).default([]),
  alternative: z.string().nullable().default(null),
});

export type PurposeAssessment = z.infer<typeof purposeAssessmentSchema>;

export interface PurposeGoalRef {
  title: string;
  description: string | null;
  status: string;
  priority: string;
}

export interface PurposeInitiativeRef {
  title: string;
  description: string | null;
  status: string;
}

export interface PurposeContext {
  organizationName: string;
  mission: string;
  missionSource: "organization.purpose" | "organization.description" | "configuration";
  goals: PurposeGoalRef[];
  initiatives: PurposeInitiativeRef[];
}

export interface PurposeAgentRef {
  id: string;
  name: string;
  purpose: string;
  responsibilities: string[];
}

export interface PurposeEvaluationInput {
  request: string;
  agent: PurposeAgentRef;
  context: PurposeContext;
}

export type PurposeEvaluator = (
  input: PurposeEvaluationInput,
) => Promise<PurposeAssessment>;
