import type {
  AgentRunStatus,
  AgentStatus,
  GoalStatus,
  InitiativeStatus,
  MembershipStatus,
  OrganizationRole,
  ParticipantType,
  PriorityLevel,
  ProficiencyLevel,
  SkillKind,
  SocialRelationshipStatus,
  SocialRelationshipType,
  TaskStatus,
  Weekday,
} from "./organization";

/**
 * Server-resolved organization the service layer is allowed to read.
 * Callers never supply this id. A future authenticated resolver can return
 * the same shape after authorization.
 */
export interface OrganizationContext {
  organizationId: string;
  name: string;
  description: string | null;
  purpose: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationStatistics {
  memberCount: number;
  activeMemberCount: number;
  inactiveMemberCount: number;
  invitedMemberCount: number;
  groupCount: number;
  organizationalRoleCount: number;
  activeGoalCount: number;
  activeInitiativeCount: number;
  openTaskCount: number;
  activeRelationshipCount: number;
  activityCount: number;
}

export interface OrganizationOverview {
  organization: OrganizationContext;
  statistics: OrganizationStatistics;
}

export interface PageResult<T> {
  items: T[];
  limit: number;
  offset: number;
  total: number;
}

export interface RoleRef {
  id: string;
  name: string;
  slug: string;
}

export interface GroupRef {
  id: string;
  name: string;
  slug: string;
}

export interface MemberDirectoryEntry {
  personId: string;
  membershipId: string;
  actorId: string | null;
  displayName: string;
  firstName: string;
  lastName: string;
  isDemo: boolean;
  systemRole: OrganizationRole;
  membershipStatus: MembershipStatus;
  organizationalRoles: RoleRef[];
  groups: GroupRef[];
}

export type MemberPage = PageResult<MemberDirectoryEntry>;

export interface MemberDirectory {
  total: number;
  activeCount: number;
  inactiveCount: number;
  invitedCount: number;
  truncated: boolean;
  members: MemberDirectoryEntry[];
}

export interface SkillRef {
  skillId: string;
  name: string;
  slug: string;
  kind: SkillKind;
  proficiency: ProficiencyLevel | null;
}

export interface AvailabilityWindow {
  id: string;
  weekday: Weekday;
  startTime: string | null;
  endTime: string | null;
  isAvailable: boolean;
  notes: string | null;
}

export type RelationshipDirection = "outgoing" | "incoming" | "symmetric";

export interface GraphNode {
  actorId: string;
  actorType: ParticipantType;
  label: string;
  personId: string | null;
  agentId: string | null;
}

export interface GraphEdge {
  id: string;
  sourceActorId: string;
  targetActorId: string;
  relationshipType: SocialRelationshipType;
  strength: number | null;
  description: string | null;
  status: SocialRelationshipStatus;
  symmetric: boolean;
}

export interface SocialGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  truncated: boolean;
}

export interface MemberRelationship {
  id: string;
  relationshipType: SocialRelationshipType;
  status: SocialRelationshipStatus;
  strength: number | null;
  description: string | null;
  direction: RelationshipDirection;
  other: GraphNode;
}

export interface MemberProfile {
  member: MemberDirectoryEntry;
  bio: string | null;
  joinedAt: string | null;
  expertise: SkillRef[];
  interests: SkillRef[];
  availability: {
    recorded: boolean;
    windows: AvailabilityWindow[];
  };
  social: {
    actorId: string | null;
    relationships: MemberRelationship[];
  };
}

export interface ConnectionsByType {
  actorId: string;
  personId: string;
  groups: Array<{
    relationshipType: SocialRelationshipType;
    relationships: MemberRelationship[];
  }>;
}

export interface MutualConnections {
  personId: string;
  otherPersonId: string;
  mutual: GraphNode[];
}

export interface ConnectedActor {
  actor: GraphNode;
  connectionCount: number;
}

export interface SocialGraphSummary {
  actorCount: number;
  activeRelationshipCount: number;
  relationshipsByType: Record<SocialRelationshipType, number>;
  highlyConnected: ConnectedActor[];
}

export interface GroupSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  memberCount: number;
}

export interface SkillDistribution {
  skillId: string;
  name: string;
  slug: string;
  kind: SkillKind;
  memberCount: number;
}

export interface GroupExpertise {
  group: GroupSummary;
  expertise: SkillDistribution[];
  interests: SkillDistribution[];
}

export interface OrganizationalRoleSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  assigneeCount: number;
}

export interface TimeInterval {
  startTime: string;
  endTime: string;
}

export interface AvailableMember {
  member: MemberDirectoryEntry;
  availableIntervals: TimeInterval[];
}

export interface AvailableMemberPage {
  items: AvailableMember[];
  limit: number;
  offset: number;
  total: number;
}

export interface OverlappingAvailability {
  personIds: string[];
  overlaps: Array<TimeInterval & { weekday: Weekday }>;
  peopleWithoutRecordedAvailability: string[];
}

export interface GoalRecord {
  id: string;
  title: string;
  description: string | null;
  status: GoalStatus;
  priority: PriorityLevel;
  initiativeIds: string[];
}

export interface InitiativeRecord {
  id: string;
  goalId: string | null;
  title: string;
  description: string | null;
  status: InitiativeStatus;
  startDate: string | null;
  targetDate: string | null;
}

export interface TaskRecord {
  id: string;
  initiativeId: string | null;
  goalId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: PriorityLevel;
  assigneeType: ParticipantType | null;
  assigneeId: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TaskPage = PageResult<TaskRecord>;

export interface GoalDetails {
  goal: GoalRecord;
  initiatives: InitiativeRecord[];
  tasks: TaskPage;
}

export interface InitiativeDetails {
  initiative: InitiativeRecord;
  goal: Pick<GoalRecord, "id" | "title" | "status" | "priority"> | null;
  tasks: TaskPage;
}

export interface ActivityRecord {
  id: string;
  actorType: ParticipantType;
  actorId: string | null;
  activityType: string;
  summary: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type ActivityPage = PageResult<ActivityRecord>;

/**
 * Organization-scoped interaction between humans and agents.
 * Distinct from social relationships: an interaction is an event, not a tie.
 */
export interface InteractionActorRef {
  actorType: ParticipantType;
  actorId: string;
}

export interface InteractionEvent {
  id: string;
  occurredAt: string;
  eventType: string;
  sourceActor: InteractionActorRef | null;
  targetActor: InteractionActorRef | null;
  initiativeId: string | null;
  collaborationId: string | null;
  description: string;
  isSeededDemoHistory: boolean;
  isSimulated: boolean;
}

export type InteractionHistoryPage = PageResult<InteractionEvent>;

export interface GroupBridge {
  leftGroup: GroupSummary;
  rightGroup: GroupSummary;
  sharedMembers: MemberDirectoryEntry[];
  graph: SocialGraph;
}

export interface OrganizationalSnapshot {
  generatedAt: string;
  organization: OrganizationContext;
  statistics: OrganizationStatistics;
  goals: GoalRecord[];
  initiatives: InitiativeRecord[];
  groups: GroupSummary[];
  memberDirectory: MemberDirectory;
  organizationalRoles: OrganizationalRoleSummary[];
  expertiseDistribution: SkillDistribution[];
  socialGraph: SocialGraphSummary;
  openTasks: TaskRecord[];
  recentActivities: ActivityRecord[];
}

export interface ContextHealthCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface ContextHealthReport {
  status: "ok" | "degraded" | "unavailable";
  checkedAt: string;
  organization: { id: string; name: string } | null;
  checks: ContextHealthCheck[];
}

export interface AgentParticipant {
  agentId: string;
  actorId: string;
  definitionId: string;
  name: string;
  description: string | null;
  purpose: string | null;
  agentType: string;
  status: AgentStatus;
  capabilities: string[];
  toolCategories: string[];
  allowedTools: string[];
  suggestedPrompt: string;
}

export interface AgentRunSummary {
  id: string;
  agentId: string;
  status: AgentRunStatus;
  toolName: string | null;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  inputPreview: string | null;
  responsePreview: string | null;
}
