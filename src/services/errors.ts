import { z } from "zod";

export class OrganizationalDataError extends Error {
  readonly code = "organizational_data_error";

  constructor(message: string) {
    super(message);
    this.name = "OrganizationalDataError";
  }
}

export class OrganizationalInputError extends Error {
  readonly code = "invalid_input";

  constructor(message: string) {
    super(message);
    this.name = "OrganizationalInputError";
  }
}

export class OrganizationalNotFoundError extends Error {
  readonly code = "not_found";

  constructor(message: string) {
    super(message);
    this.name = "OrganizationalNotFoundError";
  }
}

export class DemoOrganizationMissingError extends Error {
  readonly code = "demo_organization_missing";

  constructor() {
    super(
      "The configured demo organization does not exist. SwingX will not fall back to another organization.",
    );
    this.name = "DemoOrganizationMissingError";
  }
}

export function failQuery(
  error: { message: string } | null,
  operation: string,
): never {
  if (error) {
    console.error(`[swingx] ${operation} failed: ${error.message}`);
  } else {
    console.error(`[swingx] ${operation} failed.`);
  }

  throw new OrganizationalDataError(`${operation} failed.`);
}

export function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);

  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join(".") : "input";
        return `${path}: ${issue.message}`;
      })
      .join("; ");

    throw new OrganizationalInputError(message);
  }

  return parsed.data;
}
