export const ORGANIZATIONAL_AGENT_DEFINITION_IDS = [
  "organization-coordinator",
  "event-planner",
  "communications-agent",
] as const;

export type OrganizationalAgentDefinitionId =
  (typeof ORGANIZATIONAL_AGENT_DEFINITION_IDS)[number];

export const COORDINATOR_TOOLS = [
  "get_organization_overview",
  "get_organization_statistics",
  "search_members",
  "get_member_profile",
  "list_groups",
  "get_group_details",
  "get_group_members",
  "list_organizational_roles",
  "list_expertise_distribution",
  "find_members_with_expertise",
  "find_people_sharing_interest",
  "get_social_graph_summary",
  "identify_highly_connected_members",
  "get_relationships_for_person",
  "find_mutual_connections",
  "get_immediate_network",
  "list_goals",
  "list_initiatives",
  "list_open_tasks",
  "list_recent_activities",
  "find_members_available",
] as const;

export const EVENT_PLANNER_TOOLS = [
  "search_members",
  "get_member_profile",
  "list_groups",
  "get_group_details",
  "get_group_members",
  "list_organizational_roles",
  "find_members_with_expertise",
  "find_people_sharing_interest",
  "get_relationships_for_person",
  "find_mutual_connections",
  "identify_highly_connected_members",
  "get_immediate_network",
  "get_member_availability",
  "find_members_available",
  "find_members_for_event_requirement",
  "list_goals",
  "list_initiatives",
  "list_open_tasks",
] as const;

export const COMMUNICATIONS_TOOLS = [
  "get_organization_overview",
  "search_members",
  "get_member_profile",
  "list_groups",
  "get_group_details",
  "get_group_members",
  "list_organizational_roles",
  "find_members_with_expertise",
  "find_people_sharing_interest",
  "get_relationships_for_person",
  "find_mutual_connections",
  "identify_highly_connected_members",
] as const;

export interface OrganizationalAgentCatalogEntry {
  definitionId: OrganizationalAgentDefinitionId;
  name: string;
  description: string;
  purpose: string;
  agentType: OrganizationalAgentDefinitionId;
  capabilities: string[];
  toolCategories: string[];
  tools: readonly string[];
  suggestedPrompt: string;
}

export const ORGANIZATIONAL_AGENT_CATALOG: readonly OrganizationalAgentCatalogEntry[] =
  [
    {
      definitionId: "organization-coordinator",
      name: "Organization Coordinator",
      description:
        "Organizational intelligence and coordination. Understands the club as a whole and helps people coordinate around shared goals.",
      purpose:
        "Understand the organization as a whole and help people coordinate around shared goals.",
      agentType: "organization-coordinator",
      capabilities: [
        "Understand organizational structure, members, groups and roles",
        "Read the social graph and identify relevant connections",
        "Understand goals, initiatives and outstanding tasks",
        "Identify people, capabilities and coordination gaps",
        "Recommend specialist agents without commanding them",
        "Provide a concise organizational overview",
      ],
      toolCategories: [
        "organization",
        "members",
        "groups",
        "roles",
        "expertise",
        "graph",
        "availability",
        "work",
        "activity",
      ],
      tools: COORDINATOR_TOOLS,
      suggestedPrompt:
        "Give me an overview of SwingX Rowing Club. What capabilities do we have, who are our key connectors, and where could we improve coordination?",
    },
    {
      definitionId: "event-planner",
      name: "Event Planner",
      description:
        "Event planning and coordination. Turns an event objective into an actionable, people-aware plan.",
      purpose: "Turn an event objective into an actionable, people-aware plan.",
      agentType: "event-planner",
      capabilities: [
        "Understand an event objective and its constraints",
        "Discover relevant people using skills, interests, groups and roles",
        "Consider recorded availability when proposing participants",
        "Use social relationships to suggest useful introductions",
        "Propose event responsibilities without assigning them",
        "Identify missing information and coordination risks",
      ],
      toolCategories: [
        "members",
        "groups",
        "roles",
        "expertise",
        "graph",
        "availability",
        "work",
      ],
      tools: EVENT_PLANNER_TOOLS,
      suggestedPrompt:
        "Help us organize an introductory rowing day for 20 prospective members. Who should help, what responsibilities do we need, and what should we do next?",
    },
    {
      definitionId: "communications-agent",
      name: "Communications Agent",
      description:
        "Organizational communications. Helps the club communicate clearly with the right people.",
      purpose:
        "Help the organization communicate effectively with the right people.",
      agentType: "communications-agent",
      capabilities: [
        "Identify appropriate audiences from roles, groups and interests",
        "Draft invitations, updates, reminders and coordination messages",
        "Adapt tone to the intended audience",
        "Explain why a recipient or group is relevant",
        "Draft only — never send external messages",
      ],
      toolCategories: ["organization", "members", "groups", "roles", "expertise", "graph"],
      tools: COMMUNICATIONS_TOOLS,
      suggestedPrompt:
        "Draft an invitation for our introductory rowing day for prospective members. Suggest who should receive it and explain the audience selection.",
    },
  ];

export function isOrganizationalAgentDefinitionId(
  value: string,
): value is OrganizationalAgentDefinitionId {
  return (ORGANIZATIONAL_AGENT_DEFINITION_IDS as readonly string[]).includes(
    value,
  );
}

export function catalogEntryFor(
  definitionId: string,
): OrganizationalAgentCatalogEntry | undefined {
  return ORGANIZATIONAL_AGENT_CATALOG.find(
    (entry) => entry.definitionId === definitionId,
  );
}
