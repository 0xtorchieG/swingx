import { extractJsonObject } from "../collaboration/parse";
import { DEFAULT_XAI_MODEL } from "../providers/config";
import { createXaiProvider } from "../providers/xai";
import type { ModelProvider } from "../providers/types";
import type {
  PurposeAssessment,
  PurposeEvaluationInput,
  PurposeEvaluator,
  PurposeOutcome,
} from "./types";
import { purposeAssessmentSchema } from "./types";

const EVALUATOR_TIMEOUT_MS = 20_000;

const EVALUATOR_INSTRUCTIONS = `You assess whether a request to an organizational AI agent supports the organization's mission.

Return JSON only, matching:
{
  "outcome": "aligned" | "adjacent" | "out_of_scope" | "unclear",
  "explanation": "short human-friendly reason",
  "supportingGoals": ["goal titles that apply"],
  "alternative": "a mission-aligned alternative, or null"
}

Rules:
- aligned: the request clearly advances the mission, a current goal, or a current initiative.
- adjacent: not the named goal, but it can reasonably support the mission (for example attracting people toward rowing).
- out_of_scope: independent of the mission, or a different sport/community without a rowing connection.
- unclear: too vague to judge; ask for a connection to the mission.
- Do not invent goals. Only cite goals or initiatives provided in the context.
- Keep explanation constructive and specific. Do not use policy jargon such as guardrail, evaluator, or out_of_scope.
- Prefer adjacent over out_of_scope when the request could bring people into the club's on-water activity.
- An independent swimming competition with no rowing purpose is out of scope.
- A joint rowing and swimming open day to attract members is adjacent.
- "Organize a sports event" with no further detail is unclear.`;

function unclearAssessment(explanation: string): PurposeAssessment {
  return {
    outcome: "unclear",
    explanation,
    supportingGoals: [],
    alternative: null,
  };
}

export function assessmentBlocksExecution(
  assessment: PurposeAssessment,
): boolean {
  return assessment.outcome === "out_of_scope" || assessment.outcome === "unclear";
}

export function allowAllPurposeEvaluator(): PurposeEvaluator {
  return async () => ({
    outcome: "aligned",
    explanation: "Request accepted for test execution.",
    supportingGoals: [],
    alternative: null,
  });
}

export function fixedPurposeEvaluator(
  outcome: PurposeOutcome,
  extras?: Partial<PurposeAssessment>,
): PurposeEvaluator {
  return async () =>
    purposeAssessmentSchema.parse({
      outcome,
      explanation:
        extras?.explanation ??
        (outcome === "aligned"
          ? "This supports the club's current rowing goals."
          : outcome === "adjacent"
            ? "This can support the club if we keep it tied to rowing."
            : outcome === "out_of_scope"
              ? "This does not support the club's current rowing purpose."
              : "It is not clear how this supports the club's current goals."),
      supportingGoals: extras?.supportingGoals ?? [],
      alternative:
        extras?.alternative ??
        (outcome === "out_of_scope"
          ? "Explore a joint water sports open day that introduces people to rowing."
          : null),
    });
}

export function createModelPurposeEvaluator(options?: {
  provider?: ModelProvider;
}): PurposeEvaluator {
  return async (input: PurposeEvaluationInput): Promise<PurposeAssessment> => {
    let provider: ModelProvider;
    try {
      provider = options?.provider ?? createXaiProvider();
    } catch {
      return unclearAssessment(
        "I could not check how this request relates to the club's goals. Please say how it supports welcoming prospective members or shared on-water activity.",
      );
    }

    try {
      const context = input.context;
      const completion = await provider.complete({
        model: DEFAULT_XAI_MODEL,
        temperature: 0,
        maxOutputTokens: 400,
        timeoutMs: EVALUATOR_TIMEOUT_MS,
        messages: [
          { role: "system", content: EVALUATOR_INSTRUCTIONS },
          {
            role: "user",
            content: JSON.stringify({
              request: input.request,
              agent: input.agent,
              organization: {
                name: context.organizationName,
                mission: context.mission,
                goals: context.goals,
                initiatives: context.initiatives,
              },
            }),
          },
        ],
      });

      const text = completion.message.content;
      if (!text) {
        return unclearAssessment(
          "I could not tell how this request supports the club's goals. Could you be more specific?",
        );
      }

      const parsed = purposeAssessmentSchema.safeParse(extractJsonObject(text));
      if (!parsed.success) {
        return unclearAssessment(
          "I could not tell how this request supports the club's goals. Could you be more specific?",
        );
      }

      return parsed.data;
    } catch {
      return unclearAssessment(
        "I could not check how this request relates to the club's goals. Please say how it supports welcoming prospective members or shared on-water activity.",
      );
    }
  };
}

export async function evaluatePurposeAlignment(
  input: PurposeEvaluationInput,
  evaluator: PurposeEvaluator,
): Promise<PurposeAssessment> {
  const assessment = await evaluator(input);
  const parsed = purposeAssessmentSchema.safeParse(assessment);
  if (!parsed.success) {
    return unclearAssessment(
      "I could not tell how this request supports the club's goals. Could you be more specific?",
    );
  }
  return parsed.data;
}
