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
export type AgentRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "awaiting_approval"
  | "cancelled";
export type CollaborationStatus =
  | "pending"
  | "running"
  | "failed"
  | "completed"
  | "cancelled";
export type CollaborationStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";
export type CollaborationWorkItemStatus = "proposed";
export type SkillKind = "expertise" | "interest";
export type ProficiencyLevel = "novice" | "intermediate" | "advanced" | "expert";
export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";
export type SocialRelationshipType =
  | "FRIENDS_WITH"
  | "MENTORS"
  | "COACHES"
  | "TRAINS_WITH"
  | "COLLABORATES_WITH"
  | "BOAT_MATES_WITH"
  | "INTRODUCED_BY";
export type SocialRelationshipStatus = "active" | "inactive";

export type Organization = TableRow<"organizations">;
export type Profile = TableRow<"profiles">;
export type Person = TableRow<"people">;
export type OrganizationMember = TableRow<"organization_members">;
export type Actor = TableRow<"actors">;
export type OrganizationalRole = TableRow<"organizational_roles">;
export type OrganizationalRoleAssignment =
  TableRow<"organizational_role_assignments">;
export type Group = TableRow<"groups">;
export type GroupMembership = TableRow<"group_memberships">;
export type Skill = TableRow<"skills">;
export type PersonSkill = TableRow<"person_skills">;
export type PersonAvailability = TableRow<"person_availability">;
export type SocialRelationship = TableRow<"social_relationships">;
export type Agent = TableRow<"agents">;
export type Goal = TableRow<"goals">;
export type Initiative = TableRow<"initiatives">;
export type Task = TableRow<"tasks">;
export type Approval = TableRow<"approvals">;
export type AgentRun = TableRow<"agent_runs">;
export type Activity = TableRow<"activities">;
export type Collaboration = TableRow<"collaborations">;
export type CollaborationStep = TableRow<"collaboration_steps">;
export type CollaborationArtifact = TableRow<"collaboration_artifacts">;
export type CollaborationWorkItem = TableRow<"collaboration_work_items">;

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

export const SOCIAL_RELATIONSHIP_TYPES = [
  "FRIENDS_WITH",
  "MENTORS",
  "COACHES",
  "TRAINS_WITH",
  "COLLABORATES_WITH",
  "BOAT_MATES_WITH",
  "INTRODUCED_BY",
] as const satisfies readonly SocialRelationshipType[];

export const SKILL_KINDS = [
  "expertise",
  "interest",
] as const satisfies readonly SkillKind[];
