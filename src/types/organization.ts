import type { TableRow } from "./database";

export type OrganizationRole = "owner" | "admin" | "member";
export type MembershipStatus = "invited" | "active" | "inactive";
export type AgentStatus = "active" | "inactive" | "paused";
export type GoalStatus = "draft" | "active" | "completed" | "cancelled";
export type PriorityLevel = "low" | "medium" | "high" | "urgent";
export type InitiativeStatus =
  | "draft"
  | "planned"
  | "active"
  | "completed"
  | "cancelled";
export type TaskStatus =
  | "todo"
  | "in_progress"
  | "blocked"
  | "completed"
  | "cancelled";
export type ParticipantType = "human" | "agent";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "cancelled";
export type AgentExecutionStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "awaiting_approval"
  | "cancelled";

export type Organization = TableRow<"organizations">;
export type Profile = TableRow<"profiles">;
export type OrganizationMember = TableRow<"organization_members">;
export type Agent = TableRow<"agents">;
export type Goal = TableRow<"goals">;
export type Initiative = TableRow<"initiatives">;
export type Task = TableRow<"tasks">;
export type Approval = TableRow<"approvals">;
export type AgentExecution = TableRow<"agent_executions">;
export type Activity = TableRow<"activities">;

export const ORGANIZATION_ROLES = [
  "owner",
  "admin",
  "member",
] as const satisfies readonly OrganizationRole[];

export const MEMBERSHIP_STATUSES = [
  "invited",
  "active",
  "inactive",
] as const satisfies readonly MembershipStatus[];

export const PARTICIPANT_TYPES = [
  "human",
  "agent",
] as const satisfies readonly ParticipantType[];
