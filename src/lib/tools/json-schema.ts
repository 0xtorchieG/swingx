import { toJSONSchema, type z } from "zod";

export function zodToToolParameters(
  schema: z.ZodType,
): Record<string, unknown> {
  const jsonSchema = {
    ...(toJSONSchema(schema, { target: "draft-07" }) as Record<string, unknown>),
  };
  delete jsonSchema.$schema;
  delete jsonSchema.$id;
  const rest = jsonSchema;

  if (rest.type !== "object") {
    return {
      type: "object",
      properties: {},
      additionalProperties: false,
    };
  }

  return rest;
}
