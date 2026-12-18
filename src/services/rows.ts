import { z } from "zod";
import { failQuery, OrganizationalDataError } from "./errors";

export const uuidSchema = z.string().uuid();

export function readRow<T>(
  operation: string,
  schema: z.ZodType<T>,
  value: unknown,
): T {
  const parsed = schema.safeParse(value);

  if (!parsed.success) {
    console.error(`[swingx] ${operation} returned an unexpected shape.`);
    throw new OrganizationalDataError(
      `${operation} returned an unexpected result.`,
    );
  }

  return parsed.data;
}

export function readRows<T>(
  operation: string,
  schema: z.ZodType<T>,
  value: unknown,
): T[] {
  return readRow(operation, z.array(schema), value ?? []);
}

export function embedded<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => {
    if (Array.isArray(value)) {
      return value.length === 1 ? value[0] : value;
    }

    return value;
  }, schema);
}

export function embeddedOrNull<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => {
    if (Array.isArray(value)) {
      if (value.length === 0) {
        return null;
      }

      if (value.length === 1) {
        return value[0];
      }
    }

    return value ?? null;
  }, schema.nullable());
}

export const strengthSchema = z.preprocess((value) => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string" && value.trim() !== "") {
    return Number(value);
  }

  return value;
}, z.number().nullable());

export const dbTimeSchema = z
  .string()
  .nullable()
  .transform((value) => {
    if (value === null) {
      return null;
    }

    const match = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);

    if (!match) {
      return value;
    }

    return `${match[1]}:${match[2]}:${match[3] ?? "00"}`;
  })
  .refine((value) => value === null || /^\d{2}:\d{2}:\d{2}$/.test(value));

export async function queryList<T>(
  operation: string,
  schema: z.ZodType<T>,
  request: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const { data, error } = await request;

  if (error) {
    failQuery(error, operation);
  }

  return readRows(operation, schema, data ?? []);
}

export async function queryMaybe<T>(
  operation: string,
  schema: z.ZodType<T>,
  request: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T | null> {
  const { data, error } = await request;

  if (error) {
    failQuery(error, operation);
  }

  if (data === null || data === undefined) {
    return null;
  }

  return readRow(operation, schema, data);
}

export function chunk<T>(values: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }

  return chunks;
}

export async function queryCount(
  operation: string,
  request: PromiseLike<{
    count: number | null;
    error: { message: string } | null;
  }>,
): Promise<number> {
  const { count, error } = await request;

  if (error || count === null) {
    failQuery(error, operation);
  }

  return count;
}
