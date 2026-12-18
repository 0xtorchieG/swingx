import "server-only";

import { z } from "zod";
import type {
  GoalDetails,
  GoalRecord,
  InitiativeDetails,
  InitiativeRecord,
  TaskPage,
  TaskRecord,
} from "@/types/organizational-context";
import type { TaskStatus } from "@/types/organization";
import { getOrganizationContext } from "./context";
import { getServiceClient, type ServiceClient } from "./db";
import { failQuery, OrganizationalNotFoundError, parseInput } from "./errors";
import {
  openTaskQuerySchema,
  pageWindow,
  taskQuerySchema,
  type OpenTaskQueryInput,
  type TaskQueryInput,
} from "./inputs";
import { queryList, queryMaybe, readRows, uuidSchema } from "./rows";

const OPEN_TASK_STATUSES = ["todo", "in_progress", "blocked"] as const;

const TASK_COLUMNS =
  "id, initiative_id, goal_id, title, description, status, priority, assignee_type, assignee_id, due_date, created_at, updated_at";

const goalSchema = z.object({
  id: uuidSchema,
  title: z.string(),
  description: z.string().nullable(),
  status: z.enum(["draft", "active", "completed", "cancelled"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
});

const initiativeSchema = z.object({
  id: uuidSchema,
  goal_id: uuidSchema.nullable(),
  title: z.string(),
  description: z.string().nullable(),
  status: z.enum(["draft", "planned", "active", "completed", "cancelled"]),
  start_date: z.string().nullable(),
  target_date: z.string().nullable(),
});

const taskSchema = z.object({
  id: uuidSchema,
  initiative_id: uuidSchema.nullable(),
  goal_id: uuidSchema.nullable(),
  title: z.string(),
  description: z.string().nullable(),
  status: z.enum(["todo", "in_progress", "blocked", "completed", "cancelled"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  assignee_type: z.enum(["human", "agent"]).nullable(),
  assignee_id: uuidSchema.nullable(),
  due_date: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

type GoalRow = z.infer<typeof goalSchema>;
type InitiativeRow = z.infer<typeof initiativeSchema>;

function toInitiative(row: InitiativeRow): InitiativeRecord {
  return {
    id: row.id,
    goalId: row.goal_id,
    title: row.title,
    description: row.description,
    status: row.status,
    startDate: row.start_date,
    targetDate: row.target_date,
  };
}

function toGoal(row: GoalRow, initiativeIds: string[]): GoalRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    initiativeIds,
  };
}

function toTask(row: z.infer<typeof taskSchema>): TaskRecord {
  return {
    id: row.id,
    initiativeId: row.initiative_id,
    goalId: row.goal_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assigneeType: row.assignee_type,
    assigneeId: row.assignee_id,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadInitiativeRows(): Promise<InitiativeRow[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();

  return queryList(
    "Load initiatives",
    initiativeSchema,
    client
      .from("initiatives")
      .select("id, goal_id, title, description, status, start_date, target_date")
      .eq("organization_id", context.organizationId)
      .order("title", { ascending: true })
      .limit(200),
  );
}

export async function listInitiatives(): Promise<InitiativeRecord[]> {
  const rows = await loadInitiativeRows();
  return rows.map(toInitiative);
}

export async function listGoals(): Promise<GoalRecord[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [goals, initiatives] = await Promise.all([
    queryList(
      "Load goals",
      goalSchema,
      client
        .from("goals")
        .select("id, title, description, status, priority")
        .eq("organization_id", context.organizationId)
        .order("title", { ascending: true })
        .limit(200),
    ),
    loadInitiativeRows(),
  ]);

  return goals.map((goal) =>
    toGoal(
      goal,
      initiatives.filter((initiative) => initiative.goal_id === goal.id).map((initiative) => initiative.id),
    ),
  );
}

async function requireGoal(goalId: string): Promise<GoalRow> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const goal = await queryMaybe(
    "Load goal",
    goalSchema,
    client
      .from("goals")
      .select("id, title, description, status, priority")
      .eq("organization_id", context.organizationId)
      .eq("id", goalId)
      .maybeSingle(),
  );

  if (!goal) {
    throw new OrganizationalNotFoundError(
      "Goal was not found in the demo organization.",
    );
  }

  return goal;
}

async function requireInitiative(initiativeId: string): Promise<InitiativeRow> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const initiative = await queryMaybe(
    "Load initiative",
    initiativeSchema,
    client
      .from("initiatives")
      .select("id, goal_id, title, description, status, start_date, target_date")
      .eq("organization_id", context.organizationId)
      .eq("id", initiativeId)
      .maybeSingle(),
  );

  if (!initiative) {
    throw new OrganizationalNotFoundError(
      "Initiative was not found in the demo organization.",
    );
  }

  return initiative;
}

export async function assertInitiativeExists(initiativeId: string): Promise<void> {
  await requireInitiative(initiativeId);
}

async function queryTasks(
  client: ServiceClient,
  organizationId: string,
  filters: {
    statuses?: readonly TaskStatus[];
    goalId?: string;
    initiativeId?: string;
    initiativeIds?: readonly string[];
  },
  page: { limit: number; offset: number },
): Promise<TaskPage> {
  let request = client
    .from("tasks")
    .select(TASK_COLUMNS, { count: "exact" })
    .eq("organization_id", organizationId);

  if (filters.statuses && filters.statuses.length > 0) {
    request = request.in("status", [...filters.statuses]);
  }

  if (filters.initiativeId) {
    request = request.eq("initiative_id", filters.initiativeId);
  }

  if (filters.goalId && filters.initiativeIds && filters.initiativeIds.length > 0) {
    request = request.or(
      `goal_id.eq.${filters.goalId},initiative_id.in.(${filters.initiativeIds.join(",")})`,
    );
  } else if (filters.goalId) {
    request = request.eq("goal_id", filters.goalId);
  }

  const { data, error, count } = await request
    .order("updated_at", { ascending: false })
    .range(page.offset, page.offset + page.limit - 1);

  if (error || count === null) {
    failQuery(error, "Load tasks");
  }

  return {
    items: readRows("Load tasks", taskSchema, data ?? []).map(toTask),
    limit: page.limit,
    offset: page.offset,
    total: count,
  };
}

export async function listTasks(input?: TaskQueryInput): Promise<TaskPage> {
  const parsed = parseInput(taskQuerySchema, input ?? {});
  const page = pageWindow(parsed, 25);
  const context = await getOrganizationContext();

  if (parsed.goalId) {
    await requireGoal(parsed.goalId);
  }

  if (parsed.initiativeId) {
    await requireInitiative(parsed.initiativeId);
  }

  return queryTasks(
    getServiceClient(),
    context.organizationId,
    {
      statuses: parsed.statuses,
      goalId: parsed.goalId,
      initiativeId: parsed.initiativeId,
    },
    page,
  );
}

export async function listOpenTasks(input?: OpenTaskQueryInput): Promise<TaskPage> {
  const parsed = parseInput(openTaskQuerySchema, input ?? {});
  return listTasks({
    ...parsed,
    statuses: [...OPEN_TASK_STATUSES],
  });
}

export async function listTasksForGoal(goalId: string, input?: TaskQueryInput): Promise<TaskPage> {
  const id = parseInput(uuidSchema, goalId);
  const parsed = parseInput(taskQuerySchema, input ?? {});
  const page = pageWindow(parsed, 25);
  const goal = await requireGoal(id);
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const initiatives = await queryList(
    "Load goal initiatives",
    z.object({ id: uuidSchema }),
    client
      .from("initiatives")
      .select("id")
      .eq("organization_id", context.organizationId)
      .eq("goal_id", goal.id),
  );

  return queryTasks(
    client,
    context.organizationId,
    {
      statuses: parsed.statuses,
      goalId: goal.id,
      initiativeIds: initiatives.map((initiative) => initiative.id),
    },
    page,
  );
}

export async function listTasksForInitiative(
  initiativeId: string,
  input?: TaskQueryInput,
): Promise<TaskPage> {
  const id = parseInput(uuidSchema, initiativeId);
  const parsed = parseInput(taskQuerySchema, input ?? {});
  const initiative = await requireInitiative(id);

  return listTasks({
    ...parsed,
    initiativeId: initiative.id,
  });
}

export async function getGoalDetails(goalId: string): Promise<GoalDetails> {
  const id = parseInput(uuidSchema, goalId);
  const goal = await requireGoal(id);
  const initiatives = (await loadInitiativeRows()).filter(
    (initiative) => initiative.goal_id === goal.id,
  );
  const tasks = await listTasksForGoal(goal.id, { limit: 25, offset: 0 });

  return {
    goal: toGoal(
      goal,
      initiatives.map((initiative) => initiative.id),
    ),
    initiatives: initiatives.map(toInitiative),
    tasks,
  };
}

export async function getInitiativeDetails(
  initiativeId: string,
): Promise<InitiativeDetails> {
  const initiative = await requireInitiative(parseInput(uuidSchema, initiativeId));
  const goal = initiative.goal_id ? await requireGoal(initiative.goal_id) : null;
  const tasks = await listTasksForInitiative(initiative.id, { limit: 25, offset: 0 });

  return {
    initiative: toInitiative(initiative),
    goal: goal
      ? {
          id: goal.id,
          title: goal.title,
          status: goal.status,
          priority: goal.priority,
        }
      : null,
    tasks,
  };
}
