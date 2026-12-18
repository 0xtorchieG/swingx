/**
 * Ticket 10: idempotent demo interaction history.
 * Run: node scripts/generate-interaction-history-seed.mjs
 * generate-graph-seed.mjs appends this block when rewriting seed.sql.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const ORG = "a0000000-0000-4000-8000-000000000001";
const INITIATIVE = "a0000000-0000-4000-8000-000000000003";
const COLLAB = "f3000000-0000-4000-8000-000000000001";
const MARKER = "-- Ticket 10 — seeded organizational interaction history";

const pad = (n) => String(n).padStart(12, "0");
const person = (n) => `c0000000-0000-4000-8000-${pad(n)}`;
const activityId = (n) => `f0000000-0000-4000-8000-${pad(n)}`;
const runId = (n) => `f2000000-0000-4000-8000-${pad(n)}`;
const stepId = (n) => `f3100000-0000-4000-8000-${pad(n)}`;
const artifactId = (n) => `f3200000-0000-4000-8000-${pad(n)}`;
const workId = (n) => `f3300000-0000-4000-8000-${pad(n)}`;

const COORDINATOR = "e0000000-0000-4000-8000-000000000001";
const EVENT_PLANNER = "e0000000-0000-4000-8000-000000000002";
const COMMUNICATIONS = "e0000000-0000-4000-8000-000000000003";

const HELENA = person(1);
const MARCUS = person(2);
const PRIYA = person(3);
const OWEN = person(4);
const SOFIA = person(5);
const JONAS = person(6);
const AMELIA = person(7);
const LUCA = person(8);
const DANIEL = person(9);
const CLAIRE = person(14);
const SOPHIE = person(43);
const JAMIE = person(44);
const NINA = person(45);
const AISHA = person(47);
const KATE = person(49);

function sql(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

function jsonb(value) {
  return `${sql(JSON.stringify(value))}::jsonb`;
}

function ts(value) {
  return `${sql(value)}::timestamptz`;
}

function meta({
  targetType = null,
  targetId = null,
  simulated = false,
  agentRunId = null,
  entity = "initiative",
} = {}) {
  const record = {
    seeded: true,
    source: "demo_seed",
    initiativeId: INITIATIVE,
    collaborationId: COLLAB,
  };
  if (simulated) record.simulated = true;
  if (targetType && targetId) {
    record.targetActorType = targetType;
    record.targetActorId = targetId;
  }
  if (agentRunId) record.agentRunId = agentRunId;
  if (entity === "collaboration") record.entity = "collaboration";
  return record;
}

const brief = {
  artifactType: "organizational_brief",
  objective:
    "Help us organize an introductory rowing day for 20 prospective members.",
  organizationalContext: {
    goal: "Organize an introductory rowing day",
    initiative: "Introductory Rowing Day",
    relevantGroups: [
      "Events & Community",
      "Coaching Team",
      "Equipment & Safety",
    ],
    relevantRoles: [
      "Event Organizer",
      "Safety Officer",
      "Communications Lead",
      "Volunteer Coordinator",
    ],
    relevantPeople: [
      {
        name: "Claire Dubois",
        why: "Runs the introductory courses and already collaborates with the event organizers.",
      },
      {
        name: "Sophie Laurent",
        why: "Event organizer for marquees, timetables and first-timer days.",
      },
      {
        name: "Sofia Almeida",
        why: "Safety officer; capsize drills are treated as non-negotiable.",
      },
      {
        name: "Kate Brennan",
        why: "Paramedic and first-aid trainer already linked to intro-course cover.",
      },
      {
        name: "Jonas Berg",
        why: "Equipment manager; boat-bay capacity and kit need a named owner.",
      },
    ],
    connections: [
      "Claire Dubois collaborates with Sophie Laurent on introductory rowing day coaching and logistics.",
      "Sofia Almeida collaborates with Kate Brennan on water safety and first aid cover.",
    ],
  },
  coordinationRisks: [
    "Saturday morning overlaps with masters and junior sessions if squad boats are pulled.",
    "Safety and first-aid cover must be confirmed before any public invitation.",
    "No date, venue booking or fee has been decided.",
  ],
  missingInformation: [
    "Confirmed date and tide window.",
    "How many club boats can be reserved without disrupting squads.",
    "Whether a public invitation should be sent, and by whom.",
  ],
  facts: [
    "The club has an active goal to organize an introductory rowing day for 20 prospective members.",
    "The linked initiative is planned, not yet active.",
    "Claire Dubois runs introductory courses.",
  ],
  recommendations: [
    "Ask the Event Planner to staff the day from people with recorded Saturday availability and relevant expertise.",
    "Treat every suggested responsibility as a proposal until a human accepts it.",
  ],
  assumptions: [
    "A Saturday morning remains the intended window because several named people have recorded Saturday availability.",
  ],
  briefForEventPlanner:
    "Plan a people-aware introductory rowing day for about 20 first-timers. Prefer Claire Dubois for coaching, Sophie Laurent for the timetable, Sofia Almeida and Kate Brennan for safety, Jonas Berg for boats, and Jamie Cole for volunteers. Do not assign work. Flag missing date, boat capacity and invitation authority.",
};

const eventPlan = {
  artifactType: "event_plan",
  outline: {
    title: "Introductory Rowing Day",
    purpose:
      "Welcome about 20 prospective members to a first session on the water, with a bankside briefing and a short outing.",
    format:
      "Bankside welcome, safety briefing, two or three short outings in club boats, then a café debrief.",
    capacity: "About 20 prospective members plus club helpers.",
    suggestedTiming:
      "Saturday morning is the recorded availability overlap for several suggested people. This is not a confirmed booking.",
    suggestedVenueApproach:
      "Use the club boathouse and the usual stretch of water. No external venue is required on current information.",
    safetyConsiderations: [
      "Capsize drill briefing before anyone goes afloat.",
      "Named first-aid cover on the bank.",
      "Do not pull racing boats if the head coach objects.",
    ],
  },
  responsibilities: [
    {
      role: "Introductory coaching",
      description: "Lead first-timer outings and keep groups small.",
      suggestedPerson: "Claire Dubois",
      rationale: "Runs the introductory courses and has recorded Saturday availability.",
      availabilityNote: "Saturday window is recorded weekly availability, not confirmed event attendance.",
    },
    {
      role: "Safety briefing",
      description: "Deliver the cold-water and capsize briefing.",
      suggestedPerson: "Sofia Almeida",
      rationale: "Safety officer; treats cold-water briefings as non-negotiable.",
      availabilityNote: null,
    },
    {
      role: "First-aid cover",
      description: "Bankside first aid for the session.",
      suggestedPerson: "Kate Brennan",
      rationale: "Paramedic already linked to intro-course medical cover.",
      availabilityNote: "Saturday availability is recorded; attendance is not confirmed.",
    },
    {
      role: "Volunteer coordination",
      description: "Match helpers to bankside jobs so first-timers are not left standing.",
      suggestedPerson: "Jamie Cole",
      rationale: "Volunteer coordinator; already collaborates with Sophie Laurent on open days.",
      availabilityNote: null,
    },
    {
      role: "Photography",
      description: "Capture the day for later communications. Optional.",
      suggestedPerson: "Nina Petrov",
      rationale: "Club photographer; collaborates with Luca Bianchi on open-day optics.",
      availabilityNote: null,
    },
  ],
  missingEventInformation: [
    "Confirmed Saturday date.",
    "Boat allocation agreed with Jonas Berg and Daniel Okonkwo.",
    "Whether juniors get a taster slot.",
  ],
  facts: [
    "Claire Dubois, Kate Brennan and several events volunteers have recorded Saturday morning availability.",
    "Daniel Okonkwo is head coach; squad boats are a coordination risk.",
  ],
  proposals: [
    "Propose Claire Dubois for introductory coaching, not as an assignment.",
    "Propose Sofia Almeida for the safety briefing.",
    "Keep photography optional.",
  ],
  assumptions: [
    "A Saturday morning remains feasible if squad training is not displaced.",
  ],
  proposedWorkItems: [
    {
      title: "Confirm Saturday boat allocation",
      description:
        "Ask Jonas Berg and Daniel Okonkwo which boats can be reserved without disrupting squads.",
      suggestedPerson: "Jonas Berg",
      suggestedAgent: null,
      rationale: "Equipment and head-coach agreement is still missing.",
      dependencies: [],
      status: "proposed",
    },
    {
      title: "Draft safety briefing outline",
      description:
        "Sofia Almeida could outline the capsize and cold-water briefing if she accepts.",
      suggestedPerson: "Sofia Almeida",
      suggestedAgent: null,
      rationale: "Safety cover is a precondition of any public invitation.",
      dependencies: [],
      status: "proposed",
    },
  ],
};

const responsibilityProposals = {
  artifactType: "responsibility_proposals",
  responsibilities: eventPlan.responsibilities,
  note: "Proposals only. Nobody has been assigned or has accepted a responsibility.",
};

const communicationsDraft = {
  artifactType: "communications_draft",
  isDraft: true,
  internalReviewers: [
    {
      name: "Luca Bianchi",
      why: "Communications lead; writes the newsletter people actually open.",
    },
    {
      name: "Helena Voss",
      why: "Club president; board sponsorship of the introductory rowing day.",
    },
  ],
  publicAudience: {
    description:
      "Prospective members and people already close to the club who might bring a first-timer.",
    supportedByOrganizationalInformation: true,
  },
  audienceRationale:
    "The initiative is an introductory day for prospective members. Luca Bianchi and Aisha Rahman can help keep the tone welcoming and honest about the river.",
  invitationDraft:
    "Draft only — not sent.\n\nSubject: Come try rowing with SwingX\n\nWe are planning an introductory rowing day for people who have never been in a boat, or who want a gentle first session with the club. The Event Planner has sketched a Saturday-morning format with a bankside briefing, short outings, and a café debrief.\n\nDate, meeting point and kit list are still to be confirmed. This draft does not invent a booking link, a fee or a start time.\n\nIf you would like to be told when those details are real, reply to Luca Bianchi. Nothing in this message is a public send.",
  missingInformation: [
    "Confirmed date and start time.",
    "Fee, if any.",
    "Who is authorized to send the invitation.",
  ],
  inventedDetailsAvoided: [
    "No invented date.",
    "No invented venue address.",
    "No invented fee or booking URL.",
  ],
  facts: [
    "Luca Bianchi is communications lead.",
    "Aisha Rahman wants the intro day to mention the water, not just the boats.",
  ],
  proposals: [
    "Keep the invitation as an internal draft until Helena or Luca authorizes a send.",
    "Mention river stewardship in one short paragraph if Aisha's note is used.",
  ],
  assumptions: [
    "The eventual public audience is prospective members rather than the whole current membership.",
  ],
};

const consolidatedPlan = {
  artifactType: "consolidated_plan",
  objectiveAndContext:
    "The club is planning an introductory rowing day for about 20 prospective members. The Coordinator identified Claire Dubois, Sophie Laurent, Sofia Almeida, Kate Brennan and Jonas Berg as the relevant people. Humans later added calendar, safety, boat-bay, newsletter and river-stewardship notes. No date is confirmed.",
  eventProposal:
    "A Saturday-morning bankside welcome, safety briefing, short outings and café debrief, using the club boathouse. Squad boats stay with the squad unless Daniel Okonkwo agrees otherwise.",
  suggestedResponsibilities: eventPlan.responsibilities,
  communicationsDraft: communicationsDraft.invitationDraft,
  outstandingDecisions: [
    "Date and tide window.",
    "Boat allocation.",
    "Whether a public invitation is sent, and by whom.",
    "Whether juniors get a taster slot.",
  ],
  missingInformation: [
    "Confirmed Saturday date.",
    "Fee policy.",
    "Junior taster capacity, if any.",
  ],
  recommendedNextSteps: [
    "Helena Voss reviews the consolidated plan.",
    "Marcus Chen checks the race calendar.",
    "Jonas Berg and Daniel Okonkwo confirm boats.",
    "Do not send the invitation draft.",
  ],
  facts: [
    "Claire Dubois runs introductory courses.",
    "Several suggested people have recorded Saturday availability.",
    "The invitation exists only as a draft.",
  ],
  proposals: [
    "Proposed responsibilities remain proposals.",
    "Photography stays optional.",
  ],
  assumptions: [
    "Saturday morning remains the intended window until a human picks a date.",
  ],
  specialistContributionsPreserved: {
    coordinator:
      "Named Claire Dubois, Sophie Laurent, Sofia Almeida, Kate Brennan and Jonas Berg from organizational records, and listed coordination risks around squad boats and unconfirmed dates.",
    eventPlanner:
      "Turned the brief into a Saturday-morning format with proposed responsibilities and recorded-availability caveats.",
    communications:
      "Drafted an invitation that names no date, fee or booking link, and flagged Luca Bianchi and Helena Voss as internal reviewers.",
  },
  proposedWorkItems: [
    {
      title: "Confirm Saturday boat allocation",
      description:
        "Ask Jonas Berg and Daniel Okonkwo which boats can be reserved without disrupting squads.",
      suggestedPerson: "Jonas Berg",
      suggestedAgent: null,
      rationale: "Equipment and head-coach agreement is still missing.",
      dependencies: [],
      status: "proposed",
    },
    {
      title: "Review invitation draft",
      description:
        "Luca Bianchi could review the unsent draft if he accepts. The Communications Agent must not send it.",
      suggestedPerson: "Luca Bianchi",
      suggestedAgent: "communications-agent",
      rationale: "The draft is internal until a human authorizes a send.",
      dependencies: [],
      status: "proposed",
    },
    {
      title: "Decide junior taster slots",
      description:
        "Amelia Hart asked whether juniors get a short taster. That is an outstanding human decision.",
      suggestedPerson: "Amelia Hart",
      suggestedAgent: null,
      rationale: "Youth programme implications are not yet decided.",
      dependencies: [],
      status: "proposed",
    },
    {
      title: "Confirm first-aid cover",
      description:
        "Kate Brennan is the suggested bankside first-aider. This remains a proposal.",
      suggestedPerson: "Kate Brennan",
      suggestedAgent: null,
      rationale: "Safety cover is a precondition of any public invitation.",
      dependencies: ["Confirm Saturday boat allocation"],
      status: "proposed",
    },
  ],
};

const artifacts = {
  brief,
  eventPlan,
  responsibilityProposals,
  communicationsDraft,
  consolidatedPlan,
};

const events = [
  {
    n: 1,
    at: "2026-12-02 09:15:00+00",
    actorType: "human",
    actorId: HELENA,
    type: "initiative.opened",
    entity: "initiative",
    summary:
      "Helena Voss opened planning for the Introductory Rowing Day and asked the club to treat it as a shared goal, not a side project.",
  },
  {
    n: 2,
    at: "2026-12-02 09:22:00+00",
    actorType: "human",
    actorId: HELENA,
    type: "human.requested",
    entity: "initiative",
    targetType: "agent",
    targetId: COORDINATOR,
    summary:
      "Helena Voss asked the Organization Coordinator to find members with relevant expertise for the introductory rowing day.",
  },
  {
    n: 3,
    at: "2026-12-02 10:05:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: CLAIRE,
    summary:
      "Organization Coordinator identified Claire Dubois as the member who already runs introductory courses.",
  },
  {
    n: 4,
    at: "2026-12-02 10:08:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: SOPHIE,
    summary:
      "Organization Coordinator identified Sophie Laurent as the event organizer for first-timer days and timetables.",
  },
  {
    n: 5,
    at: "2026-12-02 10:11:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: SOFIA,
    summary:
      "Organization Coordinator identified Sofia Almeida as safety officer for the capsize and cold-water briefing.",
  },
  {
    n: 6,
    at: "2026-12-02 10:14:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: KATE,
    summary:
      "Organization Coordinator identified Kate Brennan as the paramedic already linked to intro-course first-aid cover.",
  },
  {
    n: 7,
    at: "2026-12-02 10:18:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: JONAS,
    summary:
      "Organization Coordinator identified Jonas Berg as equipment manager for boat-bay capacity and kit.",
  },
  {
    n: 8,
    at: "2026-12-02 14:30:00+00",
    actorType: "human",
    actorId: MARCUS,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: COORDINATOR,
    summary:
      "Marcus Chen contributed race-calendar constraints: avoid the weekend of the next hosted head if the intro day is to stay welcoming.",
  },
  {
    n: 9,
    at: "2026-12-03 08:10:00+00",
    actorType: "human",
    actorId: SOFIA,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: COORDINATOR,
    summary:
      "Sofia Almeida contributed a safety requirement: nobody goes afloat until a capsize briefing has been given.",
  },
  {
    n: 10,
    at: "2026-12-08 09:00:00+00",
    actorType: "human",
    actorId: HELENA,
    type: "collaboration.started",
    entity: "collaboration",
    targetType: "agent",
    targetId: COORDINATOR,
    summary:
      "Helena Voss started a shared introductory-rowing-day collaboration so the Coordinator, Event Planner and Communications Agent could work from one objective.",
  },
  {
    n: 11,
    at: "2026-12-08 09:02:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "collaboration.step_completed",
    entity: "collaboration",
    agentRunId: runId(1),
    summary:
      "Organization Coordinator completed the organizational brief for the Event Planner.",
  },
  {
    n: 12,
    at: "2026-12-08 09:03:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "artifact.produced",
    entity: "collaboration",
    targetType: "agent",
    targetId: EVENT_PLANNER,
    agentRunId: runId(1),
    summary:
      "Organization Coordinator handed the organizational brief to the Event Planner, naming Claire Dubois as the relevant intro-course expert.",
  },
  {
    n: 13,
    at: "2026-12-09 10:00:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "availability.researched",
    entity: "initiative",
    agentRunId: runId(2),
    summary:
      "Event Planner researched recorded Saturday-morning availability for the introductory rowing day. Weekly windows are not confirmed attendance.",
  },
  {
    n: 14,
    at: "2026-12-09 10:06:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "availability.researched",
    entity: "initiative",
    targetType: "human",
    targetId: CLAIRE,
    agentRunId: runId(2),
    summary:
      "Event Planner found a recorded Saturday window for Claire Dubois. That is not a confirmed yes.",
  },
  {
    n: 15,
    at: "2026-12-09 10:09:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "availability.researched",
    entity: "initiative",
    targetType: "human",
    targetId: KATE,
    agentRunId: runId(2),
    summary:
      "Event Planner found a recorded Saturday window for Kate Brennan. First-aid cover is still a proposal.",
  },
  {
    n: 16,
    at: "2026-12-09 10:12:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "availability.researched",
    entity: "initiative",
    targetType: "human",
    targetId: JAMIE,
    agentRunId: runId(2),
    summary:
      "Event Planner checked recorded availability for Jamie Cole before proposing volunteer coordination.",
  },
  {
    n: 17,
    at: "2026-12-09 10:15:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "availability.researched",
    entity: "initiative",
    targetType: "human",
    targetId: SOPHIE,
    agentRunId: runId(2),
    summary:
      "Event Planner checked recorded availability for Sophie Laurent before proposing timetable ownership.",
  },
  {
    n: 18,
    at: "2026-12-09 11:20:00+00",
    actorType: "human",
    actorId: CLAIRE,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: EVENT_PLANNER,
    summary:
      "Claire Dubois contributed intro-course notes: keep first outings short, spare hats on the bank, and never launch more novices than coaches.",
  },
  {
    n: 19,
    at: "2026-12-09 11:45:00+00",
    actorType: "human",
    actorId: JONAS,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: EVENT_PLANNER,
    summary:
      "Jonas Berg contributed boat-bay capacity: two recreational eights and a pair can be spared if racing boats stay with the squad.",
  },
  {
    n: 20,
    at: "2026-12-09 13:10:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "responsibility.proposed",
    entity: "initiative",
    targetType: "human",
    targetId: SOFIA,
    agentRunId: runId(2),
    summary:
      "Event Planner proposed the safety briefing to Sofia Almeida. This is a proposal, not an assignment.",
  },
  {
    n: 21,
    at: "2026-12-09 13:12:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "responsibility.proposed",
    entity: "initiative",
    targetType: "human",
    targetId: CLAIRE,
    agentRunId: runId(2),
    summary:
      "Event Planner proposed introductory coaching to Claire Dubois. She has not accepted an assignment.",
  },
  {
    n: 22,
    at: "2026-12-09 13:14:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "responsibility.proposed",
    entity: "initiative",
    targetType: "human",
    targetId: JAMIE,
    agentRunId: runId(2),
    summary:
      "Event Planner proposed volunteer coordination to Jamie Cole. No helpers have been assigned.",
  },
  {
    n: 23,
    at: "2026-12-09 13:16:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "responsibility.proposed",
    entity: "initiative",
    targetType: "human",
    targetId: NINA,
    agentRunId: runId(2),
    summary:
      "Event Planner proposed optional photography to Nina Petrov. The proposal is not an accepted job.",
  },
  {
    n: 24,
    at: "2026-12-09 13:30:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "collaboration.step_completed",
    entity: "collaboration",
    targetType: "agent",
    targetId: COMMUNICATIONS,
    agentRunId: runId(2),
    summary:
      "Event Planner completed the event plan and handed it to the Communications Agent.",
  },
  {
    n: 25,
    at: "2026-12-09 13:31:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "artifact.produced",
    entity: "collaboration",
    targetType: "agent",
    targetId: COMMUNICATIONS,
    agentRunId: runId(2),
    summary:
      "Event Planner produced the event plan and responsibility proposals for the Communications Agent to build on.",
  },
  {
    n: 26,
    at: "2026-12-09 13:32:00+00",
    actorType: "agent",
    actorId: EVENT_PLANNER,
    type: "work_item.proposed",
    entity: "collaboration",
    targetType: "human",
    targetId: JONAS,
    agentRunId: runId(2),
    summary:
      "Event Planner proposed a work item to confirm Saturday boat allocation with Jonas Berg. Status remains proposed.",
  },
  {
    n: 27,
    at: "2026-12-11 09:15:00+00",
    actorType: "agent",
    actorId: COMMUNICATIONS,
    type: "communications.drafted",
    entity: "collaboration",
    targetType: "agent",
    targetId: EVENT_PLANNER,
    agentRunId: runId(3),
    summary:
      "Communications Agent started from the Event Planner's Saturday-morning outline rather than inventing a new format.",
  },
  {
    n: 28,
    at: "2026-12-11 09:20:00+00",
    actorType: "agent",
    actorId: COMMUNICATIONS,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: LUCA,
    agentRunId: runId(3),
    summary:
      "Communications Agent identified Luca Bianchi as the internal reviewer for any invitation draft.",
  },
  {
    n: 29,
    at: "2026-12-11 09:22:00+00",
    actorType: "agent",
    actorId: COMMUNICATIONS,
    type: "expertise.identified",
    entity: "initiative",
    targetType: "human",
    targetId: AISHA,
    agentRunId: runId(3),
    summary:
      "Communications Agent identified Aisha Rahman for a river-stewardship line in the draft, if humans want it.",
  },
  {
    n: 30,
    at: "2026-12-11 15:40:00+00",
    actorType: "human",
    actorId: LUCA,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: COMMUNICATIONS,
    summary:
      "Luca Bianchi contributed newsletter timing: hold the invitation until a date exists; do not tease an unconfirmed Saturday.",
  },
  {
    n: 31,
    at: "2026-12-11 16:05:00+00",
    actorType: "human",
    actorId: AISHA,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: COMMUNICATIONS,
    summary:
      "Aisha Rahman contributed copy notes: mention the river and a clean landing, not only the boats.",
  },
  {
    n: 32,
    at: "2026-12-12 10:00:00+00",
    actorType: "agent",
    actorId: COMMUNICATIONS,
    type: "communications.drafted",
    entity: "collaboration",
    targetType: "human",
    targetId: LUCA,
    agentRunId: runId(3),
    summary:
      "Communications Agent drafted an invitation for Luca Bianchi to review. The draft was not sent.",
  },
  {
    n: 33,
    at: "2026-12-12 10:01:00+00",
    actorType: "agent",
    actorId: COMMUNICATIONS,
    type: "collaboration.step_completed",
    entity: "collaboration",
    targetType: "agent",
    targetId: COORDINATOR,
    agentRunId: runId(3),
    summary:
      "Communications Agent completed the draft step and returned the unsent invitation to the Organization Coordinator.",
  },
  {
    n: 34,
    at: "2026-12-15 09:30:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "coordination.consolidated",
    entity: "collaboration",
    agentRunId: runId(4),
    summary:
      "Organization Coordinator consolidated contributions from the Event Planner, Communications Agent, Claire Dubois, Jonas Berg, Luca Bianchi and Aisha Rahman.",
  },
  {
    n: 35,
    at: "2026-12-15 09:45:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "collaboration.step_completed",
    entity: "collaboration",
    agentRunId: runId(4),
    summary:
      "Organization Coordinator synthesized one consolidated plan without assigning work or sending the invitation.",
  },
  {
    n: 36,
    at: "2026-12-15 09:46:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "artifact.produced",
    entity: "collaboration",
    targetType: "human",
    targetId: HELENA,
    agentRunId: runId(4),
    summary:
      "Organization Coordinator produced the consolidated plan for Helena Voss to review.",
  },
  {
    n: 37,
    at: "2026-12-15 09:50:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "work_item.proposed",
    entity: "collaboration",
    targetType: "human",
    targetId: HELENA,
    agentRunId: runId(4),
    summary:
      "Organization Coordinator proposed that Helena Voss review the plan and that outstanding decisions stay with humans.",
  },
  {
    n: 38,
    at: "2026-12-16 08:40:00+00",
    actorType: "human",
    actorId: HELENA,
    type: "proposal.reviewed",
    entity: "collaboration",
    targetType: "agent",
    targetId: COORDINATOR,
    simulated: true,
    summary:
      "Helena Voss reviewed the consolidated introductory-rowing-day proposal (simulated demo history). This is not a live approval.",
  },
  {
    n: 39,
    at: "2026-12-16 09:10:00+00",
    actorType: "human",
    actorId: MARCUS,
    type: "proposal.reviewed",
    entity: "collaboration",
    targetType: "agent",
    targetId: EVENT_PLANNER,
    simulated: true,
    summary:
      "Marcus Chen reviewed the calendar fit of the proposed Saturday window (simulated demo history). No date was locked.",
  },
  {
    n: 40,
    at: "2026-12-16 10:00:00+00",
    actorType: "human",
    actorId: PRIYA,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: COORDINATOR,
    summary:
      "Priya Raman contributed a budget note: keep the intro day inside the existing events envelope. This is not a spend approval.",
  },
  {
    n: 41,
    at: "2026-12-16 10:25:00+00",
    actorType: "human",
    actorId: OWEN,
    type: "contribution.added",
    entity: "initiative",
    summary:
      "Owen Gallagher contributed the waiver process: every first-timer still needs the standard club waiver before going afloat.",
  },
  {
    n: 42,
    at: "2026-12-16 11:00:00+00",
    actorType: "human",
    actorId: AMELIA,
    type: "human.requested",
    entity: "initiative",
    targetType: "agent",
    targetId: COORDINATOR,
    summary:
      "Amelia Hart asked the Organization Coordinator whether juniors should get a short taster slot on the intro day.",
  },
  {
    n: 43,
    at: "2026-12-16 11:08:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "agent.responded",
    entity: "initiative",
    targetType: "human",
    targetId: AMELIA,
    summary:
      "Organization Coordinator recorded Amelia Hart's junior-taster question as an outstanding human decision, not as a yes.",
  },
  {
    n: 44,
    at: "2026-12-16 11:40:00+00",
    actorType: "human",
    actorId: DANIEL,
    type: "contribution.added",
    entity: "initiative",
    targetType: "agent",
    targetId: EVENT_PLANNER,
    summary:
      "Daniel Okonkwo contributed a coaching constraint: squad boats stay with the squad unless he agrees otherwise.",
  },
  {
    n: 45,
    at: "2026-12-16 14:00:00+00",
    actorType: "agent",
    actorId: COORDINATOR,
    type: "collaboration.completed",
    entity: "collaboration",
    summary:
      "Organization Coordinator marked the demo planning collaboration complete. Outstanding decisions remain with humans; nothing was sent or assigned.",
  },
];

function toolCalls(items) {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    status: "succeeded",
    durationMs: item.durationMs,
    errorMessage: null,
  }));
}

export function buildInteractionHistorySeed() {
  const activityValues = events
    .map((event) => {
      const metadata = meta({
        targetType: event.targetType,
        targetId: event.targetId,
        simulated: event.simulated === true,
        agentRunId: event.agentRunId,
        entity: event.entity,
      });
      const entityType = event.entity;
      const entityId = event.entity === "collaboration" ? COLLAB : INITIATIVE;
      return `  (
    ${sql(activityId(event.n))},
    ${sql(ORG)},
    ${sql(event.actorType)},
    ${sql(event.actorId)},
    ${sql(event.type)},
    ${sql(event.summary)},
    ${sql(entityType)},
    ${sql(entityId)},
    ${jsonb(metadata)},
    ${ts(event.at)}
  )`;
    })
    .join(",\n");

  const run1Tools = toolCalls([
    { id: "tool-coord-overview", name: "get_organization_overview", durationMs: 180 },
    { id: "tool-coord-expertise", name: "find_members_with_expertise", durationMs: 240 },
    { id: "tool-coord-roles", name: "list_organizational_roles", durationMs: 90 },
  ]);
  const run2Tools = toolCalls([
    { id: "tool-plan-available", name: "find_members_available", durationMs: 260 },
    { id: "tool-plan-requirement", name: "find_members_for_event_requirement", durationMs: 310 },
    { id: "tool-plan-profile", name: "get_member_profile", durationMs: 140 },
  ]);
  const run3Tools = toolCalls([
    { id: "tool-comms-overview", name: "get_organization_overview", durationMs: 150 },
    { id: "tool-comms-search", name: "search_members", durationMs: 120 },
    { id: "tool-comms-profile", name: "get_member_profile", durationMs: 110 },
  ]);
  const run4Tools = toolCalls([
    { id: "tool-synth-goals", name: "list_goals", durationMs: 80 },
    { id: "tool-synth-initiatives", name: "list_initiatives", durationMs: 70 },
    { id: "tool-synth-activity", name: "list_recent_activities", durationMs: 95 },
  ]);

  return `
${MARKER}
-- Synthetic demo history for SwingX Rowing Club. Re-running this seed upserts
-- on stable ids and must not duplicate events. It does not create Auth users,
-- change social relationships, assign tasks, send messages, or record live
-- approvals. Human reviews are marked simulated. Proposed work stays proposed.
--
-- Expected after a clean seed:
--   45 activities (all metadata.seeded = true)
--   4 agent_runs, 1 completed collaboration, 4 steps, 5 artifacts, 4 proposed work items
--   social_relationships remain 127
--   tasks remain 0

insert into public.agent_runs (
  id,
  organization_id,
  agent_id,
  tool_name,
  attempt,
  outcome,
  status,
  error_message,
  approval_required,
  started_at,
  completed_at,
  created_at
)
values
  (
    ${sql(runId(1))},
    ${sql(ORG)},
    ${sql(COORDINATOR)},
    'find_members_with_expertise',
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      prompt: "Identify members with relevant expertise for the introductory rowing day.",
      tool_calls: run1Tools,
    })},
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      summary: "Named Claire Dubois, Sophie Laurent, Sofia Almeida, Kate Brennan and Jonas Berg from organizational records.",
    })},
    'succeeded',
    null,
    false,
    ${ts("2026-12-08 08:54:00+00")},
    ${ts("2026-12-08 09:02:00+00")},
    ${ts("2026-12-08 08:54:00+00")}
  ),
  (
    ${sql(runId(2))},
    ${sql(ORG)},
    ${sql(EVENT_PLANNER)},
    'find_members_available',
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      prompt: "Turn the coordinator brief into a people-aware event plan. Do not assign work.",
      tool_calls: run2Tools,
    })},
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      summary: "Drafted a Saturday-morning outline and proposed responsibilities without assigning them.",
    })},
    'succeeded',
    null,
    false,
    ${ts("2026-12-09 09:55:00+00")},
    ${ts("2026-12-09 13:30:00+00")},
    ${ts("2026-12-09 09:55:00+00")}
  ),
  (
    ${sql(runId(3))},
    ${sql(ORG)},
    ${sql(COMMUNICATIONS)},
    'search_members',
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      prompt: "Draft an invitation from the Event Planner plan. Do not send it.",
      tool_calls: run3Tools,
    })},
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      summary: "Produced an unsent invitation draft for Luca Bianchi and Helena Voss to review.",
    })},
    'succeeded',
    null,
    false,
    ${ts("2026-12-11 09:10:00+00")},
    ${ts("2026-12-12 10:01:00+00")},
    ${ts("2026-12-11 09:10:00+00")}
  ),
  (
    ${sql(runId(4))},
    ${sql(ORG)},
    ${sql(COORDINATOR)},
    'list_recent_activities',
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      prompt: "Consolidate specialist and human contributions into one plan.",
      tool_calls: run4Tools,
    })},
    ${jsonb({
      seeded: true,
      source: "demo_seed",
      summary: "Synthesized a consolidated plan. Outstanding decisions remain with humans.",
    })},
    'succeeded',
    null,
    false,
    ${ts("2026-12-15 09:20:00+00")},
    ${ts("2026-12-15 09:45:00+00")},
    ${ts("2026-12-15 09:20:00+00")}
  )
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  agent_id = excluded.agent_id,
  tool_name = excluded.tool_name,
  attempt = excluded.attempt,
  outcome = excluded.outcome,
  status = excluded.status,
  error_message = excluded.error_message,
  approval_required = excluded.approval_required,
  started_at = excluded.started_at,
  completed_at = excluded.completed_at;

insert into public.collaborations (
  id,
  organization_id,
  initiative_id,
  workflow_id,
  objective,
  status,
  participating_agent_ids,
  current_step_key,
  final_result,
  error_message,
  created_at,
  started_at,
  completed_at,
  updated_at
)
values (
  ${sql(COLLAB)},
  ${sql(ORG)},
  ${sql(INITIATIVE)},
  'introductory-rowing-day',
  'Demo history: organize an introductory rowing day for 20 prospective members. Seeded collaboration — not a live run.',
  'completed',
  ARRAY['organization-coordinator','event-planner','communications-agent']::text[],
  null,
  ${jsonb(consolidatedPlan)},
  null,
  ${ts("2026-12-08 09:00:00+00")},
  ${ts("2026-12-08 09:00:00+00")},
  ${ts("2026-12-16 14:00:00+00")},
  ${ts("2026-12-16 14:00:00+00")}
)
on conflict (id) do update
set
  initiative_id = excluded.initiative_id,
  workflow_id = excluded.workflow_id,
  objective = excluded.objective,
  status = excluded.status,
  participating_agent_ids = excluded.participating_agent_ids,
  current_step_key = excluded.current_step_key,
  final_result = excluded.final_result,
  error_message = excluded.error_message,
  created_at = excluded.created_at,
  started_at = excluded.started_at,
  completed_at = excluded.completed_at,
  updated_at = excluded.updated_at;

insert into public.collaboration_steps (
  id,
  collaboration_id,
  organization_id,
  step_key,
  step_index,
  title,
  agent_definition_id,
  agent_run_id,
  status,
  input,
  response_text,
  tool_activity,
  error_message,
  attempt_count,
  started_at,
  completed_at,
  created_at,
  updated_at
)
values
  (
    ${sql(stepId(1))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    'coordinator-brief',
    0,
    'Organization Coordinator prepares the brief',
    'organization-coordinator',
    ${sql(runId(1))},
    'completed',
    ${jsonb({ seeded: true, source: "demo_seed" })},
    ${sql(JSON.stringify(brief, null, 2))},
    ${jsonb(run1Tools)},
    null,
    1,
    ${ts("2026-12-08 08:54:00+00")},
    ${ts("2026-12-08 09:02:00+00")},
    ${ts("2026-12-08 08:54:00+00")},
    ${ts("2026-12-08 09:02:00+00")}
  ),
  (
    ${sql(stepId(2))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    'event-plan',
    1,
    'Event Planner drafts the event plan',
    'event-planner',
    ${sql(runId(2))},
    'completed',
    ${jsonb({ seeded: true, source: "demo_seed" })},
    ${sql(JSON.stringify(eventPlan, null, 2))},
    ${jsonb(run2Tools)},
    null,
    1,
    ${ts("2026-12-09 09:55:00+00")},
    ${ts("2026-12-09 13:30:00+00")},
    ${ts("2026-12-09 09:55:00+00")},
    ${ts("2026-12-09 13:30:00+00")}
  ),
  (
    ${sql(stepId(3))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    'communications-draft',
    2,
    'Communications Agent drafts the invitation',
    'communications-agent',
    ${sql(runId(3))},
    'completed',
    ${jsonb({ seeded: true, source: "demo_seed" })},
    ${sql(JSON.stringify(communicationsDraft, null, 2))},
    ${jsonb(run3Tools)},
    null,
    1,
    ${ts("2026-12-11 09:10:00+00")},
    ${ts("2026-12-12 10:01:00+00")},
    ${ts("2026-12-11 09:10:00+00")},
    ${ts("2026-12-12 10:01:00+00")}
  ),
  (
    ${sql(stepId(4))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    'coordinator-synthesis',
    3,
    'Organization Coordinator synthesizes the plan',
    'organization-coordinator',
    ${sql(runId(4))},
    'completed',
    ${jsonb({ seeded: true, source: "demo_seed" })},
    ${sql(JSON.stringify(consolidatedPlan, null, 2))},
    ${jsonb(run4Tools)},
    null,
    1,
    ${ts("2026-12-15 09:20:00+00")},
    ${ts("2026-12-15 09:45:00+00")},
    ${ts("2026-12-15 09:20:00+00")},
    ${ts("2026-12-15 09:45:00+00")}
  )
on conflict (id) do update
set
  collaboration_id = excluded.collaboration_id,
  organization_id = excluded.organization_id,
  step_key = excluded.step_key,
  step_index = excluded.step_index,
  title = excluded.title,
  agent_definition_id = excluded.agent_definition_id,
  agent_run_id = excluded.agent_run_id,
  status = excluded.status,
  input = excluded.input,
  response_text = excluded.response_text,
  tool_activity = excluded.tool_activity,
  error_message = excluded.error_message,
  attempt_count = excluded.attempt_count,
  started_at = excluded.started_at,
  completed_at = excluded.completed_at,
  updated_at = excluded.updated_at;

insert into public.collaboration_artifacts (
  id,
  collaboration_id,
  organization_id,
  step_id,
  artifact_type,
  contributing_agent_id,
  payload,
  created_at,
  updated_at
)
values
  (
    ${sql(artifactId(1))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(1))},
    'organizational_brief',
    'organization-coordinator',
    ${jsonb(brief)},
    ${ts("2026-12-08 09:02:00+00")},
    ${ts("2026-12-08 09:02:00+00")}
  ),
  (
    ${sql(artifactId(2))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(2))},
    'event_plan',
    'event-planner',
    ${jsonb(eventPlan)},
    ${ts("2026-12-09 13:30:00+00")},
    ${ts("2026-12-09 13:30:00+00")}
  ),
  (
    ${sql(artifactId(3))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(2))},
    'responsibility_proposals',
    'event-planner',
    ${jsonb(responsibilityProposals)},
    ${ts("2026-12-09 13:30:00+00")},
    ${ts("2026-12-09 13:30:00+00")}
  ),
  (
    ${sql(artifactId(4))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(3))},
    'communications_draft',
    'communications-agent',
    ${jsonb(communicationsDraft)},
    ${ts("2026-12-12 10:01:00+00")},
    ${ts("2026-12-12 10:01:00+00")}
  ),
  (
    ${sql(artifactId(5))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(4))},
    'consolidated_plan',
    'organization-coordinator',
    ${jsonb(consolidatedPlan)},
    ${ts("2026-12-15 09:45:00+00")},
    ${ts("2026-12-15 09:45:00+00")}
  )
on conflict (id) do update
set
  collaboration_id = excluded.collaboration_id,
  organization_id = excluded.organization_id,
  step_id = excluded.step_id,
  artifact_type = excluded.artifact_type,
  contributing_agent_id = excluded.contributing_agent_id,
  payload = excluded.payload,
  updated_at = excluded.updated_at;

insert into public.collaboration_work_items (
  id,
  collaboration_id,
  organization_id,
  step_id,
  title,
  description,
  suggested_person_name,
  suggested_agent_definition_id,
  rationale,
  dependencies,
  status,
  created_at
)
values
  (
    ${sql(workId(1))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(4))},
    'Confirm Saturday boat allocation',
    'Ask Jonas Berg and Daniel Okonkwo which boats can be reserved without disrupting squads.',
    'Jonas Berg',
    null,
    'Equipment and head-coach agreement is still missing.',
    ARRAY[]::text[],
    'proposed',
    ${ts("2026-12-15 09:45:00+00")}
  ),
  (
    ${sql(workId(2))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(4))},
    'Review invitation draft',
    'Luca Bianchi could review the unsent draft if he accepts. The Communications Agent must not send it.',
    'Luca Bianchi',
    'communications-agent',
    'The draft is internal until a human authorizes a send.',
    ARRAY[]::text[],
    'proposed',
    ${ts("2026-12-15 09:45:00+00")}
  ),
  (
    ${sql(workId(3))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(4))},
    'Decide junior taster slots',
    'Amelia Hart asked whether juniors get a short taster. That is an outstanding human decision.',
    'Amelia Hart',
    null,
    'Youth programme implications are not yet decided.',
    ARRAY[]::text[],
    'proposed',
    ${ts("2026-12-15 09:45:00+00")}
  ),
  (
    ${sql(workId(4))},
    ${sql(COLLAB)},
    ${sql(ORG)},
    ${sql(stepId(4))},
    'Confirm first-aid cover',
    'Kate Brennan is the suggested bankside first-aider. This remains a proposal.',
    'Kate Brennan',
    null,
    'Safety cover is a precondition of any public invitation.',
    ARRAY['Confirm Saturday boat allocation']::text[],
    'proposed',
    ${ts("2026-12-15 09:45:00+00")}
  )
on conflict (id) do update
set
  collaboration_id = excluded.collaboration_id,
  organization_id = excluded.organization_id,
  step_id = excluded.step_id,
  title = excluded.title,
  description = excluded.description,
  suggested_person_name = excluded.suggested_person_name,
  suggested_agent_definition_id = excluded.suggested_agent_definition_id,
  rationale = excluded.rationale,
  dependencies = excluded.dependencies,
  status = excluded.status;

insert into public.activities (
  id,
  organization_id,
  actor_type,
  actor_id,
  activity_type,
  summary,
  entity_type,
  entity_id,
  metadata,
  created_at
)
values
${activityValues}
on conflict (id) do update
set
  actor_type = excluded.actor_type,
  actor_id = excluded.actor_id,
  activity_type = excluded.activity_type,
  summary = excluded.summary,
  entity_type = excluded.entity_type,
  entity_id = excluded.entity_id,
  metadata = excluded.metadata,
  created_at = excluded.created_at;
`;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMain) {
  const out = join(__dirname, "..", "supabase", "seed.sql");
  const current = readFileSync(out, "utf8");
  const markerAt = current.indexOf(MARKER);
  const base = markerAt === -1 ? current.replace(/\s*$/, "\n") : current.slice(0, markerAt).replace(/\s*$/, "\n");
  writeFileSync(out, `${base}\n${buildInteractionHistorySeed()}`);
  console.log(`Updated ${out} with ${events.length} interaction events.`);
}

export const INTERACTION_HISTORY_EVENT_COUNT = events.length;
export const INTERACTION_HISTORY_ARTIFACTS = artifacts;
