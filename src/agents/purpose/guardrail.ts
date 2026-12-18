import type { PurposeAssessment, PurposeContext } from "./types";

export function formatPurposeResponse(
  assessment: PurposeAssessment,
  context: PurposeContext,
): string {
  if (assessment.outcome === "out_of_scope") {
    const alternative =
      assessment.alternative ??
      "We could instead plan an introductory rowing session or a joint water sports open day that introduces people to rowing.";
    return [
      `I'm here to help ${context.organizationName} live up to its purpose: ${context.mission}`,
      assessment.explanation,
      alternative,
    ].join(" ");
  }

  if (assessment.outcome === "unclear") {
    return [
      assessment.explanation,
      `The club's current focus is ${context.mission}`,
      "How does this request support that, or our introductory rowing day?",
    ].join(" ");
  }

  return assessment.explanation;
}

export function adjacentPurposePreface(
  assessment: PurposeAssessment,
  context: PurposeContext,
): string {
  return [
    `Purpose note: this request is adjacent to ${context.organizationName}'s mission (${context.mission}).`,
    "Before planning, briefly explain how the work supports welcoming prospective members or shared on-water activity.",
    assessment.explanation,
  ].join(" ");
}

export function purposeSubjectFromInput(
  input: string | Record<string, unknown>,
): string {
  if (typeof input === "string") {
    return input;
  }
  if (typeof input.message === "string" && input.message.trim()) {
    return input.message;
  }
  if (typeof input.objective === "string" && input.objective.trim()) {
    return input.objective;
  }
  return JSON.stringify(input);
}
