/**
 * One-shot generator for supabase/seed.sql.
 * Run: node scripts/generate-graph-seed.mjs
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildInteractionHistorySeed } from "./generate-interaction-history-seed.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ORG = "a0000000-0000-4000-8000-000000000001";
const GOAL = "a0000000-0000-4000-8000-000000000002";
const INITIATIVE = "a0000000-0000-4000-8000-000000000003";

const pad = (n) => String(n).padStart(12, "0");
const personId = (n) => `c0000000-0000-4000-8000-${pad(n)}`;
const actorId = (n) => `c1000000-0000-4000-8000-${pad(n)}`;
const membershipId = (n) => `c2000000-0000-4000-8000-${pad(n)}`;
const groupId = (n) => `c3000000-0000-4000-8000-${pad(n)}`;
const roleId = (n) => `c4000000-0000-4000-8000-${pad(n)}`;
const skillId = (n) => `c5000000-0000-4000-8000-${pad(n)}`;
const relId = (n) => `c6000000-0000-4000-8000-${pad(n)}`;
const groupMemId = (n) => `c7000000-0000-4000-8000-${pad(n)}`;
const roleAssignId = (n) => `c8000000-0000-4000-8000-${pad(n)}`;
const personSkillId = (n) => `c9000000-0000-4000-8000-${pad(n)}`;
const availId = (n) => `ca000000-0000-4000-8000-${pad(n)}`;

function sql(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

const GROUPS = [
  { n: 1, name: "Board & Governance", slug: "board-governance", description: "Elected officers who steward club purpose, money and safety." },
  { n: 2, name: "Coaching Team", slug: "coaching-team", description: "Coaches responsible for on-water sessions, technique and athlete development." },
  { n: 3, name: "Competitive Squad", slug: "competitive-squad", description: "Members training toward heads, regattas and crew selection." },
  { n: 4, name: "Recreational Squad", slug: "recreational-squad", description: "Members who row for fitness, friendship and time on the water." },
  { n: 5, name: "Youth Program", slug: "youth-program", description: "Junior sessions, parent volunteers and youth pathway support." },
  { n: 6, name: "Events & Community", slug: "events-community", description: "Learn-to-row days, socials, communications and volunteer coordination." },
  { n: 7, name: "Equipment & Safety", slug: "equipment-safety", description: "Boats, trailers, first aid and water-safety practice." },
];

const ROLES = [
  { n: 1, name: "Club President", slug: "club-president", description: "Chairs the board and represents the club externally." },
  { n: 2, name: "Vice President", slug: "vice-president", description: "Supports the president and coordinates partnerships and the race calendar." },
  { n: 3, name: "Head Coach", slug: "head-coach", description: "Owns the overall training philosophy and squad pathway." },
  { n: 4, name: "Assistant Coach", slug: "assistant-coach", description: "Delivers sessions for a squad or programme." },
  { n: 5, name: "Treasurer", slug: "treasurer", description: "Owns club finances, budgets and reporting." },
  { n: 6, name: "Secretary", slug: "secretary", description: "Records decisions, membership administration and correspondence." },
  { n: 7, name: "Safety Officer", slug: "safety-officer", description: "Water safety policy, capsize drills and incident review." },
  { n: 8, name: "Equipment Manager", slug: "equipment-manager", description: "Boat bay, maintenance schedule and race-day kit." },
  { n: 9, name: "Youth Coordinator", slug: "youth-coordinator", description: "Junior programme, safeguarding liaison and parent communication." },
  { n: 10, name: "Event Organizer", slug: "event-organizer", description: "Plans open days, socials and hosted races." },
  { n: 11, name: "Communications Lead", slug: "communications-lead", description: "Newsletter, website copy and public-facing messages." },
  { n: 12, name: "Volunteer Coordinator", slug: "volunteer-coordinator", description: "Matches helpers to jobs and looks after new volunteers." },
];

const SKILLS = [
  { n: 1, kind: "expertise", name: "Rowing technique", slug: "rowing-technique" },
  { n: 2, kind: "expertise", name: "Coaching", slug: "coaching" },
  { n: 3, kind: "expertise", name: "Event organization", slug: "event-organization" },
  { n: 4, kind: "expertise", name: "First aid", slug: "first-aid" },
  { n: 5, kind: "expertise", name: "Finance", slug: "finance" },
  { n: 6, kind: "expertise", name: "Marketing", slug: "marketing" },
  { n: 7, kind: "expertise", name: "Photography", slug: "photography" },
  { n: 8, kind: "expertise", name: "Boat maintenance", slug: "boat-maintenance" },
  { n: 9, kind: "expertise", name: "Fundraising", slug: "fundraising" },
  { n: 10, kind: "expertise", name: "Social media", slug: "social-media" },
  { n: 11, kind: "expertise", name: "Nutrition", slug: "nutrition" },
  { n: 12, kind: "interest", name: "Competitive rowing", slug: "competitive-rowing" },
  { n: 13, kind: "interest", name: "Recreational rowing", slug: "recreational-rowing" },
  { n: 14, kind: "interest", name: "Youth development", slug: "youth-development" },
  { n: 15, kind: "interest", name: "Community building", slug: "community-building" },
  { n: 16, kind: "interest", name: "Outdoor activities", slug: "outdoor-activities" },
  { n: 17, kind: "interest", name: "Social events", slug: "social-events" },
  { n: 18, kind: "interest", name: "Environmental sustainability", slug: "environmental-sustainability" },
];

const SKILL = Object.fromEntries(SKILLS.map((s) => [s.slug, s.n]));
const GROUP = {
  board: 1,
  coaching: 2,
  competitive: 3,
  recreational: 4,
  youth: 5,
  events: 6,
  equipment: 7,
};
const ROLE = {
  president: 1,
  vp: 2,
  headCoach: 3,
  assistantCoach: 4,
  treasurer: 5,
  secretary: 6,
  safety: 7,
  equipment: 8,
  youth: 9,
  eventOrganizer: 10,
  comms: 11,
  volunteer: 12,
};

/** @typedef {{ weekday: string, start?: string, end?: string, notes?: string, is_available?: boolean }} Avail */

/**
 * @type {Array<{
 *   n: number,
 *   first: string,
 *   last: string,
 *   display?: string,
 *   joined: string,
 *   status?: string,
 *   bio: string,
 *   groups: number[],
 *   roles?: number[],
 *   expertise: Array<[number, string]>,
 *   interests: number[],
 *   availability: Avail[],
 * }>}
 */
const PEOPLE = [
  {
    n: 1, first: "Helena", last: "Voss", joined: "2008-03-15",
    bio: "Has steered the club through two boathouse renovations and still sculls at dawn before board meetings. Members go to her when a decision needs a grown-up.",
    groups: [GROUP.board, GROUP.competitive],
    roles: [ROLE.president],
    expertise: [[SKILL["event-organization"], "advanced"], [SKILL.fundraising, "expert"], [SKILL.coaching, "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["community-building"], SKILL["youth-development"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 2, first: "Marcus", last: "Chen", joined: "2012-09-01",
    bio: "Vice president who actually books the tents. Keeps the race calendar honest and the partner clubs returning.",
    groups: [GROUP.board, GROUP.events],
    roles: [ROLE.vp, ROLE.eventOrganizer],
    expertise: [[SKILL["event-organization"], "expert"], [SKILL.marketing, "advanced"]],
    interests: [SKILL["competitive-rowing"], SKILL["social-events"], SKILL["community-building"]],
    availability: [
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
      { weekday: "sunday", start: "09:00", end: "14:00" },
    ],
  },
  {
    n: 3, first: "Priya", last: "Raman", joined: "2015-01-20",
    bio: "Chartered accountant who joined after a learn-to-row course and stayed for the people. Prefers the books boring and the accounts clean.",
    groups: [GROUP.board],
    roles: [ROLE.treasurer],
    expertise: [[SKILL.finance, "expert"], [SKILL.fundraising, "advanced"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"]],
    availability: [
      { weekday: "monday", start: "18:30", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "12:00" },
    ],
  },
  {
    n: 4, first: "Owen", last: "Gallagher", joined: "2014-06-10",
    bio: "Minutes, membership lists and a dry sense of humour. Knows every waiver the club has ever signed.",
    groups: [GROUP.board],
    roles: [ROLE.secretary],
    expertise: [[SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "20:30" },
      { weekday: "sunday", start: "13:00", end: "17:00" },
    ],
  },
  {
    n: 5, first: "Sofia", last: "Almeida", joined: "2013-04-08",
    bio: "Former lifeguard who treats cold-water briefings as non-negotiable. Rows recreationally and runs the capsize drills.",
    groups: [GROUP.board, GROUP.equipment, GROUP.coaching],
    roles: [ROLE.safety],
    expertise: [[SKILL["first-aid"], "expert"], [SKILL.coaching, "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["youth-development"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
    ],
  },
  {
    n: 6, first: "Jonas", last: "Berg", joined: "2011-02-14",
    bio: "The boat bay is his second home. Swears he can hear a loose rigger from the car park.",
    groups: [GROUP.board, GROUP.equipment],
    roles: [ROLE.equipment],
    expertise: [[SKILL["boat-maintenance"], "expert"]],
    interests: [SKILL["competitive-rowing"], SKILL["recreational-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "monday", start: "06:00", end: "08:30" },
      { weekday: "wednesday", start: "06:00", end: "08:30" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 7, first: "Amelia", last: "Hart", joined: "2016-09-05",
    bio: "Built the junior programme from a handful of after-school sessions. Parents text her first and ask permission later.",
    groups: [GROUP.board, GROUP.youth, GROUP.events],
    roles: [ROLE.youth],
    expertise: [[SKILL.coaching, "advanced"], [SKILL["event-organization"], "advanced"]],
    interests: [SKILL["youth-development"], SKILL["community-building"], SKILL["social-events"]],
    availability: [
      { weekday: "monday", start: "17:30", end: "20:30" },
      { weekday: "wednesday", start: "17:30", end: "20:30" },
      { weekday: "saturday", start: "08:00", end: "13:00" },
    ],
  },
  {
    n: 8, first: "Luca", last: "Bianchi", joined: "2018-03-22",
    bio: "Writes the newsletter people actually open. Photographers send him too many sunrise shots and he publishes the good ones.",
    groups: [GROUP.board, GROUP.events],
    roles: [ROLE.comms],
    expertise: [[SKILL.marketing, "expert"], [SKILL["social-media"], "advanced"], [SKILL.photography, "intermediate"]],
    interests: [SKILL["community-building"], SKILL["social-events"], SKILL["recreational-rowing"]],
    availability: [
      { weekday: "tuesday", start: "19:00", end: "21:00" },
      { weekday: "thursday", start: "19:00", end: "21:00" },
      { weekday: "sunday", start: "10:00", end: "16:00" },
    ],
  },
  {
    n: 9, first: "Daniel", last: "Okonkwo", joined: "2010-01-11",
    bio: "Ex-national squad, now obsessed with making SwingX the kind of club where novices become racers without burning out.",
    groups: [GROUP.coaching, GROUP.competitive],
    roles: [ROLE.headCoach],
    expertise: [[SKILL.coaching, "expert"], [SKILL["rowing-technique"], "expert"], [SKILL.nutrition, "advanced"]],
    interests: [SKILL["competitive-rowing"], SKILL["youth-development"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "06:00", end: "08:30" },
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "06:00", end: "08:30" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 10, first: "Marta", last: "Kovacs", joined: "2014-05-03",
    bio: "Specialises in adult beginners. Famous for celebrating first-time square blades as if they were medals.",
    groups: [GROUP.coaching, GROUP.recreational],
    roles: [ROLE.assistantCoach],
    expertise: [[SKILL.coaching, "expert"], [SKILL["rowing-technique"], "advanced"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"], SKILL["social-events"]],
    availability: [
      { weekday: "monday", start: "18:00", end: "21:00" },
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "12:00" },
    ],
  },
  {
    n: 11, first: "Erik", last: "Lindqvist", joined: "2017-08-19",
    bio: "Patient with juniors, strict about hydration. Races occasionally in masters so the kids see him in a racing vest too.",
    groups: [GROUP.coaching, GROUP.youth, GROUP.competitive],
    roles: [ROLE.assistantCoach],
    expertise: [[SKILL.coaching, "advanced"], [SKILL["rowing-technique"], "advanced"], [SKILL.nutrition, "intermediate"]],
    interests: [SKILL["youth-development"], SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "monday", start: "17:30", end: "20:30" },
      { weekday: "wednesday", start: "17:30", end: "20:30" },
      { weekday: "friday", start: "17:30", end: "19:30" },
      { weekday: "sunday", start: "08:00", end: "12:00" },
    ],
  },
  {
    n: 12, first: "Naomi", last: "Sato", joined: "2019-02-02",
    bio: "Sports scientist who joined for the water and stayed to rebuild the warm-up programme. Brings a stopwatch and better snacks.",
    groups: [GROUP.coaching, GROUP.competitive],
    roles: [ROLE.assistantCoach],
    expertise: [[SKILL["rowing-technique"], "expert"], [SKILL.nutrition, "expert"], [SKILL.coaching, "advanced"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "06:00", end: "08:30" },
      { weekday: "thursday", start: "06:00", end: "08:30" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 13, first: "Tomas", last: "Ribeiro", display: "Tomás Ribeiro", joined: "2016-11-30",
    bio: "Port-side specialist and unofficial rigger. Speaks boat in two languages and never leaves a wingnut finger-tight.",
    groups: [GROUP.coaching, GROUP.competitive, GROUP.equipment],
    roles: [ROLE.assistantCoach],
    expertise: [[SKILL["rowing-technique"], "expert"], [SKILL["boat-maintenance"], "advanced"], [SKILL.coaching, "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "monday", start: "06:00", end: "08:30" },
      { weekday: "wednesday", start: "06:00", end: "08:30" },
      { weekday: "friday", start: "06:00", end: "08:30" },
      { weekday: "saturday", start: "07:00", end: "11:00" },
    ],
  },
  {
    n: 14, first: "Claire", last: "Dubois", joined: "2020-06-15",
    bio: "Runs the introductory courses. Remembers every novice's first wobble and usually has a spare hat.",
    groups: [GROUP.coaching, GROUP.recreational, GROUP.events],
    roles: [ROLE.assistantCoach],
    expertise: [[SKILL.coaching, "advanced"], [SKILL["rowing-technique"], "advanced"], [SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"], SKILL["youth-development"]],
    availability: [
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
    ],
  },
  {
    n: 15, first: "Alexandra", last: "Muir", display: "Alex Muir", joined: "2013-09-12",
    bio: "Club stroke seat. Holds the squad together when winter training gets grim and the towpath is ice.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "expert"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "06:00", end: "08:30" },
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "06:00", end: "08:30" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 16, first: "Ben", last: "Walsh", joined: "2014-01-08",
    bio: "Alex's regular pair partner. Works in logistics and treats race-day kit like a military operation.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "06:00", end: "08:30" },
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 17, first: "Yara", last: "Haddad", joined: "2018-04-21",
    bio: "Moved for work, found the club through a lunchtime erg, and now sits in the women's four.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "advanced"]],
    interests: [SKILL["competitive-rowing"], SKILL["social-events"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:30", end: "12:00" },
    ],
  },
  {
    n: 18, first: "Finn", last: "O'Connor", joined: "2017-09-09",
    bio: "Loudest laugh in the boathouse. Quietly does extra tank sessions when nobody is watching.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "advanced"]],
    interests: [SKILL["competitive-rowing"], SKILL["social-events"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "sunday", start: "08:00", end: "12:00" },
    ],
  },
  {
    n: 19, first: "Mei", last: "Lin", joined: "2019-05-18",
    bio: "Lightweight sculler with a physics PhD and strong opinions about catch timing.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "expert"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "monday", start: "06:00", end: "08:00" },
      { weekday: "wednesday", start: "06:00", end: "08:00" },
      { weekday: "friday", start: "06:00", end: "08:00" },
      { weekday: "saturday", start: "07:00", end: "11:00" },
    ],
  },
  {
    n: 20, first: "Carlos", last: "Vega", joined: "2018-10-04",
    bio: "Joined after a corporate wellness day and never left. Steady seven-seat and a reliable race-day volunteer.",
    groups: [GROUP.competitive, GROUP.events],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["social-events"], SKILL["community-building"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
      { weekday: "sunday", start: "09:00", end: "13:00" },
    ],
  },
  {
    n: 21, first: "Ingrid", last: "Solberg", joined: "2015-03-27",
    bio: "Masters racer who still chases personal bests. Mentors the women's squad on race nerves with very few words.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL.coaching, "intermediate"], [SKILL.nutrition, "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "monday", start: "06:00", end: "08:30" },
      { weekday: "wednesday", start: "06:00", end: "08:30" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 22, first: "Jamal", last: "Wright", joined: "2016-07-14",
    bio: "Bow seat and unofficial DJ for the erg room. Fundraising volunteer on race weekends.",
    groups: [GROUP.competitive, GROUP.events],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL.fundraising, "intermediate"], [SKILL["social-media"], "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["social-events"], SKILL["community-building"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
    ],
  },
  {
    n: 23, first: "Sienna", last: "Park", joined: "2022-09-01",
    bio: "Two years in and already in the development eight. Still asks Ingrid about every start sequence.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:30", end: "12:00" },
    ],
  },
  {
    n: 24, first: "Hugo", last: "Fontaine", joined: "2023-01-16",
    bio: "Transfer from a university club. Learning the SwingX warm-up the hard way and grinning through it.",
    groups: [GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["social-events"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:30", end: "12:00" },
    ],
  },
  {
    n: 25, first: "Leila", last: "Nasser", joined: "2012-08-20",
    bio: "Long-standing member who rows because the river is the only inbox she cannot hear. Happily jumps in a rec eight on Sundays.",
    groups: [GROUP.competitive, GROUP.recreational],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL["first-aid"], "intermediate"]],
    interests: [SKILL["competitive-rowing"], SKILL["recreational-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "12:00" },
      { weekday: "sunday", start: "09:00", end: "13:00" },
    ],
  },
  {
    n: 26, first: "Patrick", last: "Byrne", display: "Paddy Byrne", joined: "2009-04-02",
    bio: "Everyone calls him Paddy. Has raced more heads than he can count and now prefers making other people fast.",
    groups: [GROUP.competitive, GROUP.coaching],
    expertise: [[SKILL["rowing-technique"], "expert"], [SKILL.coaching, "advanced"]],
    interests: [SKILL["competitive-rowing"], SKILL["community-building"], SKILL["youth-development"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "07:00", end: "12:00" },
    ],
  },
  {
    n: 27, first: "Ruth", last: "Keller", joined: "2009-11-11",
    bio: "The recreational squad's social glue. If you are new, she has already saved you a seat at the café.",
    groups: [GROUP.recreational, GROUP.events],
    expertise: [[SKILL["event-organization"], "advanced"], [SKILL.fundraising, "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"], SKILL["social-events"]],
    availability: [
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
      { weekday: "sunday", start: "09:00", end: "14:00" },
    ],
  },
  {
    n: 28, first: "Samir", last: "Patel", joined: "2016-03-01",
    bio: "Weekend warrior who rows to offset a desk job. Brings excellent flapjacks and never skips the cool-down.",
    groups: [GROUP.recreational],
    expertise: [[SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["outdoor-activities"], SKILL["social-events"]],
    availability: [
      { weekday: "saturday", start: "08:00", end: "12:00" },
      { weekday: "sunday", start: "09:00", end: "12:00" },
      { weekday: "wednesday", start: "18:00", end: "20:00", notes: "Occasional midweek outing when work allows." },
    ],
  },
  {
    n: 29, first: "Elena", last: "Rossi", joined: "2021-05-09",
    bio: "Joined after a friend dragged her to learn-to-row. Now she drags other friends, usually successfully.",
    groups: [GROUP.recreational],
    expertise: [[SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["social-events"], SKILL["community-building"]],
    availability: [
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "12:00" },
    ],
  },
  {
    n: 30, first: "George", last: "Whitfield", joined: "2011-06-18",
    bio: "Retired teacher, still rows twice a week. Tells the best stories about the old wooden eights.",
    groups: [GROUP.recreational],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL.coaching, "novice"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", start: "07:00", end: "09:00" },
      { weekday: "thursday", start: "07:00", end: "09:00" },
      { weekday: "saturday", start: "08:00", end: "11:00" },
    ],
  },
  {
    n: 31, first: "Hana", last: "Kim", joined: "2019-08-12", status: "inactive",
    bio: "Loves early water and late coffee. Away this season for a research posting; still on the photography thread.",
    groups: [GROUP.recreational],
    expertise: [[SKILL.photography, "advanced"], [SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["outdoor-activities"], SKILL["environmental-sustainability"]],
    availability: [
      { weekday: "saturday", start: "08:00", end: "12:00", is_available: false, notes: "Away on a research posting until spring." },
    ],
  },
  {
    n: 32, first: "Martin", last: "Shaw", joined: "2017-01-23", status: "inactive",
    bio: "Steady pair partner for George on weekday mornings. Out with a shoulder injury and counting the weeks.",
    groups: [GROUP.recreational],
    expertise: [[SKILL["boat-maintenance"], "intermediate"], [SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "tuesday", is_available: false, notes: "Shoulder rehab; not available on the water." },
      { weekday: "thursday", is_available: false, notes: "Shoulder rehab; not available on the water." },
    ],
  },
  {
    n: 33, first: "Chloe", last: "Nguyen", joined: "2020-10-07",
    bio: "Event volunteer who rows to stay sane during conference season. Knows every local caterer by first name.",
    groups: [GROUP.recreational, GROUP.events],
    expertise: [[SKILL["event-organization"], "advanced"], [SKILL.marketing, "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["social-events"], SKILL["community-building"]],
    availability: [
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "09:00", end: "17:00" },
      { weekday: "sunday", start: "10:00", end: "14:00" },
    ],
  },
  {
    n: 34, first: "Ibrahim", last: "Diallo", joined: "2018-07-30",
    bio: "Recreational sculler and the calm voice on the water. Helps with launch days without making a fuss.",
    groups: [GROUP.recreational, GROUP.equipment],
    expertise: [[SKILL["boat-maintenance"], "intermediate"], [SKILL["first-aid"], "intermediate"], [SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["outdoor-activities"], SKILL["community-building"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "20:30" },
      { weekday: "saturday", start: "08:00", end: "13:00" },
      { weekday: "sunday", start: "09:00", end: "13:00" },
    ],
  },
  {
    n: 35, first: "Fiona", last: "McLeod", joined: "2015-12-04",
    bio: "Winter swimming and winter rowing. Organises the post-session soup rota with military cheer.",
    groups: [GROUP.recreational, GROUP.events],
    expertise: [[SKILL["event-organization"], "intermediate"], [SKILL.nutrition, "intermediate"]],
    interests: [SKILL["recreational-rowing"], SKILL["social-events"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "friday", start: "18:00", end: "20:30" },
      { weekday: "saturday", start: "08:00", end: "14:00" },
      { weekday: "sunday", start: "09:00", end: "12:00" },
    ],
  },
  {
    n: 36, first: "Diego", last: "Morales", joined: "2024-03-11",
    bio: "Newest regular in the rec squad. Still learning names, already the person who unloads the trailer first.",
    groups: [GROUP.recreational],
    expertise: [[SKILL["rowing-technique"], "novice"]],
    interests: [SKILL["recreational-rowing"], SKILL["community-building"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "saturday", start: "08:00", end: "12:00" },
      { weekday: "sunday", start: "13:00", end: "16:00" },
    ],
  },
  {
    n: 37, first: "Rachel", last: "Adeyemi", joined: "2019-09-14",
    bio: "Parent of two juniors. Runs the Saturday snack table and somehow still gets twenty minutes on the water.",
    groups: [GROUP.youth, GROUP.events],
    expertise: [[SKILL["event-organization"], "intermediate"], [SKILL.fundraising, "advanced"]],
    interests: [SKILL["youth-development"], SKILL["social-events"], SKILL["community-building"]],
    availability: [
      { weekday: "wednesday", start: "17:30", end: "20:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
    ],
  },
  {
    n: 38, first: "David", last: "Okonkwo", joined: "2020-01-08",
    bio: "Daniel's younger brother. Came for family days, stayed to help with junior ergs and the odd rec outing.",
    groups: [GROUP.youth, GROUP.recreational],
    expertise: [[SKILL.coaching, "intermediate"], [SKILL["rowing-technique"], "intermediate"]],
    interests: [SKILL["youth-development"], SKILL["recreational-rowing"], SKILL["community-building"]],
    availability: [
      { weekday: "monday", start: "17:30", end: "20:00" },
      { weekday: "saturday", start: "08:00", end: "12:00" },
    ],
  },
  {
    n: 39, first: "Anika", last: "Sharma", joined: "2018-11-02",
    bio: "Fundraising lead for the junior boats. Works in philanthropy and treats grant deadlines like race starts.",
    groups: [GROUP.youth, GROUP.events],
    expertise: [[SKILL.fundraising, "expert"], [SKILL.finance, "advanced"]],
    interests: [SKILL["youth-development"], SKILL["community-building"]],
    availability: [
      { weekday: "thursday", start: "18:30", end: "21:00" },
      { weekday: "saturday", start: "09:00", end: "13:00" },
    ],
  },
  {
    n: 40, first: "Paul", last: "Jensen", joined: "2017-04-16",
    bio: "Trailer driver, parent, and the person you call when a rigger bolt vanishes at a regatta.",
    groups: [GROUP.youth, GROUP.equipment],
    expertise: [[SKILL["boat-maintenance"], "advanced"]],
    interests: [SKILL["youth-development"], SKILL["outdoor-activities"], SKILL["recreational-rowing"]],
    availability: [
      { weekday: "saturday", start: "07:00", end: "17:00" },
      { weekday: "sunday", start: "08:00", end: "14:00" },
      { weekday: "friday", start: "18:00", end: "20:00", notes: "Available for occasional towing and boat loading." },
    ],
  },
  {
    n: 41, first: "Maya", last: "Thompson", joined: "2021-09-06",
    bio: "Aged out of juniors last year and now helps Erik on Wednesday nights. Still races for fun.",
    groups: [GROUP.youth, GROUP.competitive, GROUP.coaching],
    expertise: [[SKILL["rowing-technique"], "advanced"], [SKILL.coaching, "novice"]],
    interests: [SKILL["youth-development"], SKILL["competitive-rowing"], SKILL["social-events"]],
    availability: [
      { weekday: "wednesday", start: "17:30", end: "20:30" },
      { weekday: "saturday", start: "07:30", end: "12:00" },
      { weekday: "sunday", start: "09:00", end: "13:00" },
    ],
  },
  {
    n: 42, first: "Chris", last: "Novak", joined: "2022-02-19",
    bio: "Parent volunteer who discovered he likes coxing more than watching from the bank.",
    groups: [GROUP.youth, GROUP.recreational],
    expertise: [[SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["youth-development"], SKILL["recreational-rowing"], SKILL["social-events"]],
    availability: [
      { weekday: "saturday", start: "08:00", end: "13:00" },
      { weekday: "sunday", start: "13:00", end: "16:00" },
    ],
  },
  {
    n: 43, first: "Sophie", last: "Laurent", joined: "2014-08-25",
    bio: "If it involves a marquee, a timetable or twenty nervous first-timers, Sophie is already on it.",
    groups: [GROUP.events, GROUP.recreational],
    roles: [ROLE.eventOrganizer],
    expertise: [[SKILL["event-organization"], "expert"], [SKILL.marketing, "advanced"]],
    interests: [SKILL["community-building"], SKILL["social-events"], SKILL["recreational-rowing"]],
    availability: [
      { weekday: "wednesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "18:00" },
      { weekday: "sunday", start: "09:00", end: "16:00" },
    ],
  },
  {
    n: 44, first: "James", last: "Cole", display: "Jamie Cole", joined: "2016-05-21",
    bio: "Volunteer coordinator who remembers who likes which jobs. Never lets a new helper stand around looking lost.",
    groups: [GROUP.events, GROUP.youth],
    roles: [ROLE.volunteer],
    expertise: [[SKILL["event-organization"], "advanced"], [SKILL.fundraising, "intermediate"]],
    interests: [SKILL["community-building"], SKILL["social-events"], SKILL["youth-development"]],
    availability: [
      { weekday: "monday", start: "18:30", end: "21:00" },
      { weekday: "thursday", start: "18:30", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
    ],
  },
  {
    n: 45, first: "Nina", last: "Petrov", joined: "2019-06-03",
    bio: "Club photographer and social media. Can make a rainy outing look like a recruitment poster.",
    groups: [GROUP.events],
    expertise: [[SKILL.photography, "expert"], [SKILL["social-media"], "expert"], [SKILL.marketing, "advanced"]],
    interests: [SKILL["community-building"], SKILL["social-events"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "16:00" },
      { weekday: "sunday", start: "09:00", end: "14:00" },
    ],
  },
  {
    n: 46, first: "Oliver", last: "Grant", joined: "2025-04-12",
    bio: "Joined this spring after Ruth invited him to a Saturday paddle. Still buzzing from his first eight.",
    groups: [GROUP.recreational],
    expertise: [[SKILL["rowing-technique"], "novice"]],
    interests: [SKILL["recreational-rowing"], SKILL["social-events"], SKILL["outdoor-activities"]],
    availability: [
      { weekday: "saturday", start: "08:00", end: "12:00" },
      { weekday: "sunday", start: "10:00", end: "14:00" },
    ],
  },
  {
    n: 47, first: "Aisha", last: "Rahman", joined: "2025-09-20",
    bio: "Environmental scientist who joined after a river clean-up with the club. Wants the intro day to mention the water, not just the boats.",
    groups: [GROUP.events, GROUP.recreational],
    expertise: [[SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["environmental-sustainability"], SKILL["community-building"], SKILL["recreational-rowing"]],
    availability: [
      { weekday: "saturday", start: "09:00", end: "16:00" },
      { weekday: "sunday", start: "10:00", end: "14:00" },
      { weekday: "wednesday", start: "18:00", end: "20:00", notes: "Available for occasional weekday event planning." },
    ],
  },
  {
    n: 48, first: "Theo", last: "Muller", display: "Theo Müller", joined: "2013-10-19",
    bio: "Fine carpenter who volunteers in the boat bay. Jonas trusts him with the wooden pair.",
    groups: [GROUP.equipment, GROUP.recreational],
    expertise: [[SKILL["boat-maintenance"], "expert"]],
    interests: [SKILL["recreational-rowing"], SKILL["outdoor-activities"], SKILL["environmental-sustainability"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "13:00" },
    ],
  },
  {
    n: 49, first: "Kate", last: "Brennan", joined: "2015-07-07",
    bio: "Paramedic and first-aid trainer. On the water when she can, on the bank when the club needs her.",
    groups: [GROUP.equipment, GROUP.events, GROUP.recreational],
    expertise: [[SKILL["first-aid"], "expert"], [SKILL["event-organization"], "intermediate"]],
    interests: [SKILL["community-building"], SKILL["recreational-rowing"], SKILL["youth-development"]],
    availability: [
      { weekday: "saturday", start: "08:00", end: "16:00" },
      { weekday: "sunday", start: "09:00", end: "14:00" },
      { weekday: "thursday", start: "18:00", end: "21:00", notes: "Shift-dependent; confirm the week before events." },
    ],
  },
  {
    n: 50, first: "Liam", last: "Walsh", joined: "2024-11-02",
    bio: "Ben's cousin. Came to watch a race, borrowed kit, and is now in Claire's novice group with ambitions for the development squad.",
    groups: [GROUP.recreational, GROUP.competitive],
    expertise: [[SKILL["rowing-technique"], "novice"]],
    interests: [SKILL["competitive-rowing"], SKILL["recreational-rowing"], SKILL["social-events"]],
    availability: [
      { weekday: "tuesday", start: "18:00", end: "21:00" },
      { weekday: "thursday", start: "18:00", end: "21:00" },
      { weekday: "saturday", start: "08:00", end: "12:00" },
    ],
  },
];

if (PEOPLE.length !== 50) {
  throw new Error(`Expected 50 people, got ${PEOPLE.length}`);
}

const names = new Set(PEOPLE.map((p) => p.display ?? `${p.first} ${p.last}`));
if (names.size !== 50) {
  throw new Error("Duplicate display names");
}

/**
 * Relationships: [sourcePerson, targetPerson, type, strength, description]
 * INTRODUCED_BY: source was introduced by target.
 * MENTORS / COACHES: source acts on target.
 */
const RELATIONSHIPS = [
  // COACHES
  [9, 15, "COACHES", 0.95, "Head coach of the stroke seat and the competitive programme."],
  [9, 16, "COACHES", 0.9, "Coaches Ben in the pair with Alex."],
  [9, 17, "COACHES", 0.85, "Women's four technical work."],
  [9, 18, "COACHES", 0.85, "Squad sessions and race selection."],
  [9, 19, "COACHES", 0.8, "Lightweight sculling technique."],
  [9, 20, "COACHES", 0.8, "Seven-seat work in the eight."],
  [9, 23, "COACHES", 0.75, "Development eight pathway."],
  [9, 24, "COACHES", 0.75, "Integrating a university transfer into club racing."],
  [10, 28, "COACHES", 0.8, "Adult beginner to recreational sculler."],
  [10, 29, "COACHES", 0.85, "Learn-to-row graduate still in Marta's rec sessions."],
  [10, 36, "COACHES", 0.9, "Newest rec regular."],
  [10, 46, "COACHES", 0.7, "Shares Oliver with Claire's intro course."],
  [11, 38, "COACHES", 0.8, "Junior-session support and family rowing."],
  [11, 41, "COACHES", 0.9, "Former junior, now helper and athlete."],
  [12, 15, "COACHES", 0.8, "Catch timing and warm-up design."],
  [12, 19, "COACHES", 0.85, "Sports-science support for the lightweight sculler."],
  [13, 16, "COACHES", 0.75, "Port-side blade work."],
  [13, 18, "COACHES", 0.7, "Sweep technique in the eight."],
  [14, 36, "COACHES", 0.8, "Saturday intro-to-rec bridge."],
  [14, 46, "COACHES", 0.95, "Oliver's learn-to-row coach."],
  [14, 47, "COACHES", 0.7, "Water-time during the intro pathway."],
  [14, 50, "COACHES", 0.95, "Novice group with ambitions for the development squad."],

  // MENTORS
  [1, 7, "MENTORS", 0.9, "Board succession and youth-programme politics."],
  [1, 8, "MENTORS", 0.75, "How to speak for the club in public."],
  [9, 10, "MENTORS", 0.85, "Developing the adult-beginner coaching track."],
  [9, 11, "MENTORS", 0.85, "Youth coaching standards."],
  [21, 17, "MENTORS", 0.8, "Race-day nerves and the women's four."],
  [21, 23, "MENTORS", 0.9, "Start sequences and first-year racing."],
  [26, 23, "MENTORS", 0.8, "Winter training grit."],
  [26, 24, "MENTORS", 0.9, "University racer learning club culture."],
  [26, 50, "MENTORS", 0.7, "Points Liam at the development pathway."],
  [27, 29, "MENTORS", 0.9, "How to belong in the rec squad."],
  [27, 46, "MENTORS", 0.85, "Café introductions and Saturday routines."],
  [7, 41, "MENTORS", 0.8, "From junior athlete to youth helper."],
  [15, 23, "MENTORS", 0.75, "Stroke-seat habits for the development eight."],

  // INTRODUCED_BY (source was introduced by target)
  [29, 27, "INTRODUCED_BY", 0.95, "Ruth dragged Elena to learn-to-row."],
  [36, 29, "INTRODUCED_BY", 0.85, "Elena brought Diego to a Saturday outing."],
  [46, 27, "INTRODUCED_BY", 0.95, "Ruth invited Oliver to a Saturday paddle."],
  [47, 43, "INTRODUCED_BY", 0.9, "Sophie invited Aisha after a river clean-up."],
  [50, 16, "INTRODUCED_BY", 0.95, "Ben brought his cousin to watch a race."],
  [38, 9, "INTRODUCED_BY", 0.9, "Daniel brought his brother to family days."],
  [42, 7, "INTRODUCED_BY", 0.85, "Amelia recruited Chris as a parent volunteer."],
  [23, 15, "INTRODUCED_BY", 0.7, "Alex encouraged Sienna into the development eight."],
  [24, 26, "INTRODUCED_BY", 0.75, "Paddy welcomed the university transfer."],
  [45, 8, "INTRODUCED_BY", 0.8, "Luca brought Nina in for club photography."],
  [20, 16, "INTRODUCED_BY", 0.7, "Ben sat Carlos next to him after the corporate day."],
  [33, 43, "INTRODUCED_BY", 0.8, "Sophie recruited Chloe for event catering."],

  // BOAT_MATES_WITH
  [15, 16, "BOAT_MATES_WITH", 0.95, "Regular pair."],
  [17, 18, "BOAT_MATES_WITH", 0.8, "Opposite sides of the same four / eight."],
  [19, 20, "BOAT_MATES_WITH", 0.75, "Often share a double on recovery weeks."],
  [21, 22, "BOAT_MATES_WITH", 0.8, "Masters-friendly crew pairing."],
  [23, 24, "BOAT_MATES_WITH", 0.85, "Development eight neighbours."],
  [25, 26, "BOAT_MATES_WITH", 0.9, "Long-standing crew mates."],
  [30, 32, "BOAT_MATES_WITH", 0.85, "Weekday-morning pair, paused while Martin recovers."],
  [28, 34, "BOAT_MATES_WITH", 0.7, "Weekend recreational double."],

  // TRAINS_WITH
  [9, 15, "TRAINS_WITH", 0.8, "Dawn pieces when the squad eight is not sitting."],
  [9, 12, "TRAINS_WITH", 0.75, "Coach-to-coach water time."],
  [15, 19, "TRAINS_WITH", 0.7, "Extra sculling mileage."],
  [16, 18, "TRAINS_WITH", 0.7, "Erg room regulars."],
  [27, 28, "TRAINS_WITH", 0.85, "Saturday rec outings."],
  [27, 35, "TRAINS_WITH", 0.8, "Soup-rota crew that also rows."],
  [10, 14, "TRAINS_WITH", 0.7, "Assistant coaches keeping their own rowing."],
  [31, 35, "TRAINS_WITH", 0.6, "Pre-posting weekend outings."],
  [41, 23, "TRAINS_WITH", 0.75, "Former junior and development eight overlap."],
  [46, 36, "TRAINS_WITH", 0.85, "Novices who always take the same Saturday boat."],
  [50, 46, "TRAINS_WITH", 0.7, "Claire's novice group."],
  [34, 48, "TRAINS_WITH", 0.65, "Quiet recreational sculls."],
  [30, 35, "TRAINS_WITH", 0.6, "Weekend rec eight."],
  [17, 21, "TRAINS_WITH", 0.75, "Women's squad extra sessions."],
  [20, 22, "TRAINS_WITH", 0.7, "Race-weekend doubles."],

  // FRIENDS_WITH
  [1, 9, "FRIENDS_WITH", 0.9, "President and head coach; the club's longest working friendship."],
  [1, 6, "FRIENDS_WITH", 0.8, "Boathouse years."],
  [1, 27, "FRIENDS_WITH", 0.85, "Two of the longest-standing members."],
  [2, 43, "FRIENDS_WITH", 0.85, "Events partners who also get on."],
  [2, 8, "FRIENDS_WITH", 0.7, "Board comms and calendar."],
  [3, 4, "FRIENDS_WITH", 0.8, "Treasurer and secretary; the paperwork friendship."],
  [5, 49, "FRIENDS_WITH", 0.9, "Safety officer and paramedic."],
  [6, 48, "FRIENDS_WITH", 0.85, "Boat-bay craftspeople."],
  [7, 37, "FRIENDS_WITH", 0.8, "Youth coordinator and Saturday snack table."],
  [7, 39, "FRIENDS_WITH", 0.75, "Youth programme and junior-boat fundraising."],
  [8, 45, "FRIENDS_WITH", 0.85, "Newsletter and photographer."],
  [9, 38, "FRIENDS_WITH", 0.95, "Brothers."],
  [15, 17, "FRIENDS_WITH", 0.7, "Women's squad social core."],
  [16, 50, "FRIENDS_WITH", 0.9, "Cousins."],
  [18, 22, "FRIENDS_WITH", 0.8, "Erg-room noise."],
  [27, 29, "FRIENDS_WITH", 0.9, "Café regulars."],
  [27, 33, "FRIENDS_WITH", 0.75, "Rec rowing and events."],
  [27, 43, "FRIENDS_WITH", 0.85, "Social heart of the club."],
  [28, 29, "FRIENDS_WITH", 0.7, "Saturday flapjacks."],
  [37, 42, "FRIENDS_WITH", 0.75, "Parents on the bank."],
  [37, 40, "FRIENDS_WITH", 0.7, "Junior trailer and snacks."],
  [43, 44, "FRIENDS_WITH", 0.9, "Events and volunteers."],
  [43, 45, "FRIENDS_WITH", 0.75, "Open-day optics."],
  [44, 7, "FRIENDS_WITH", 0.8, "Volunteers and youth."],
  [4, 30, "FRIENDS_WITH", 0.7, "Secretary and the retired teacher."],
  [25, 27, "FRIENDS_WITH", 0.75, "Long-standing members who cross squads."],
  [19, 12, "FRIENDS_WITH", 0.7, "Technique nerds."],

  // COLLABORATES_WITH
  [1, 2, "COLLABORATES_WITH", 0.9, "Board leadership."],
  [1, 3, "COLLABORATES_WITH", 0.85, "Budget and purpose."],
  [1, 7, "COLLABORATES_WITH", 0.85, "Youth programme on the board agenda."],
  [2, 43, "COLLABORATES_WITH", 0.95, "Race calendar and hosted events."],
  [2, 9, "COLLABORATES_WITH", 0.8, "When the squad can actually race."],
  [3, 39, "COLLABORATES_WITH", 0.9, "Club accounts and junior-boat grants."],
  [5, 6, "COLLABORATES_WITH", 0.85, "Safety and equipment."],
  [5, 49, "COLLABORATES_WITH", 0.95, "Water safety and first aid cover."],
  [6, 13, "COLLABORATES_WITH", 0.8, "Rigging and repairs."],
  [6, 40, "COLLABORATES_WITH", 0.75, "Trailer and boat loading."],
  [7, 11, "COLLABORATES_WITH", 0.9, "Youth programme delivery."],
  [7, 44, "COLLABORATES_WITH", 0.85, "Parent helpers and junior days."],
  [8, 45, "COLLABORATES_WITH", 0.9, "Club communications and photography."],
  [8, 43, "COLLABORATES_WITH", 0.8, "Event copy and open-day comms."],
  [9, 7, "COLLABORATES_WITH", 0.8, "Pathway from juniors into senior squads."],
  [9, 10, "COLLABORATES_WITH", 0.85, "Adult beginner to competitive handoff."],
  [10, 14, "COLLABORATES_WITH", 0.9, "Learn-to-row and recreational coaching."],
  [14, 43, "COLLABORATES_WITH", 0.95, "Introductory rowing day coaching and logistics."],
  [14, 49, "COLLABORATES_WITH", 0.8, "First-aid cover on intro courses."],
  [43, 44, "COLLABORATES_WITH", 0.95, "Open days need both a timetable and helpers."],
  [43, 49, "COLLABORATES_WITH", 0.9, "Introductory rowing day medical cover."],
  [43, 47, "COLLABORATES_WITH", 0.8, "Sustainability story for the intro day."],
  [44, 37, "COLLABORATES_WITH", 0.8, "Volunteer rotas and the snack table."],
  [39, 7, "COLLABORATES_WITH", 0.85, "Junior fundraising and programme needs."],
  [20, 43, "COLLABORATES_WITH", 0.7, "Race-day volunteer lead."],
  [22, 43, "COLLABORATES_WITH", 0.7, "Race-weekend fundraising stall."],
  [33, 43, "COLLABORATES_WITH", 0.9, "Catering and event ops."],
  [12, 9, "COLLABORATES_WITH", 0.85, "Training programme design."],
  [8, 47, "COLLABORATES_WITH", 0.65, "Comms around river stewardship."],
  [1, 43, "COLLABORATES_WITH", 0.8, "Board sponsorship of the introductory rowing day."],
];

function valuesList(rows) {
  return rows.map((row) => `  (${row.join(", ")})`).join(",\n");
}

function buildSeed() {
  const peopleRows = PEOPLE.map((p) => [
    sql(personId(p.n)),
    sql(p.display ?? `${p.first} ${p.last}`),
    sql(p.first),
    sql(p.last),
    sql(p.bio),
    sql(p.joined),
    sql(p.status ?? "active"),
    "true",
  ]);

  const actorRows = PEOPLE.map((p) => [
    sql(actorId(p.n)),
    sql(ORG),
    sql("human"),
    sql(personId(p.n)),
  ]);

  const membershipRows = PEOPLE.map((p) => [
    sql(membershipId(p.n)),
    sql(ORG),
    sql(personId(p.n)),
    sql("member"),
    sql(p.status ?? "active"),
  ]);

  const groupRows = GROUPS.map((g) => [
    sql(groupId(g.n)),
    sql(ORG),
    sql(g.name),
    sql(g.slug),
    sql(g.description),
  ]);

  const roleRows = ROLES.map((r) => [
    sql(roleId(r.n)),
    sql(ORG),
    sql(r.name),
    sql(r.slug),
    sql(r.description),
  ]);

  const skillRows = SKILLS.map((s) => [
    sql(skillId(s.n)),
    sql(ORG),
    sql(s.name),
    sql(s.slug),
    sql(s.kind),
  ]);

  let groupMemN = 0;
  const groupMemRows = [];
  for (const p of PEOPLE) {
    for (const g of p.groups) {
      groupMemN += 1;
      groupMemRows.push([
        sql(groupMemId(groupMemN)),
        sql(ORG),
        sql(groupId(g)),
        sql(personId(p.n)),
      ]);
    }
  }

  let roleAssignN = 0;
  const roleAssignRows = [];
  for (const p of PEOPLE) {
    for (const r of p.roles ?? []) {
      roleAssignN += 1;
      roleAssignRows.push([
        sql(roleAssignId(roleAssignN)),
        sql(ORG),
        sql(roleId(r)),
        sql(personId(p.n)),
      ]);
    }
  }

  let personSkillN = 0;
  const personSkillRows = [];
  for (const p of PEOPLE) {
    for (const [skillN, proficiency] of p.expertise) {
      personSkillN += 1;
      personSkillRows.push([
        sql(personSkillId(personSkillN)),
        sql(ORG),
        sql(personId(p.n)),
        sql(skillId(skillN)),
        sql(proficiency),
      ]);
    }
    for (const skillN of p.interests) {
      personSkillN += 1;
      personSkillRows.push([
        sql(personSkillId(personSkillN)),
        sql(ORG),
        sql(personId(p.n)),
        sql(skillId(skillN)),
        "null",
      ]);
    }
  }

  let availN = 0;
  const availRows = [];
  for (const p of PEOPLE) {
    for (const slot of p.availability) {
      availN += 1;
      availRows.push([
        sql(availId(availN)),
        sql(personId(p.n)),
        sql(slot.weekday),
        slot.start ? sql(slot.start) : "null",
        slot.end ? sql(slot.end) : "null",
        slot.is_available === false ? "false" : "true",
        sql(slot.notes ?? null),
      ]);
    }
  }

  const seenRel = new Set();
  const relRows = RELATIONSHIPS.map((rel, index) => {
    const [source, target, type, strength, description] = rel;
    const key = `${source}:${target}:${type}`;
    const reverseKey = `${target}:${source}:${type}`;
    if (seenRel.has(key)) {
      throw new Error(`Duplicate relationship ${key}`);
    }
    seenRel.add(key);
    const symmetric = ["FRIENDS_WITH", "TRAINS_WITH", "COLLABORATES_WITH", "BOAT_MATES_WITH"];
    if (symmetric.includes(type) && seenRel.has(reverseKey)) {
      throw new Error(`Symmetric duplicate ${key}`);
    }
    if (symmetric.includes(type)) {
      seenRel.add(reverseKey);
    }
    if (source === target) {
      throw new Error(`Reflexive relationship ${key}`);
    }
    return [
      sql(relId(index + 1)),
      sql(ORG),
      sql(actorId(source)),
      sql(actorId(target)),
      sql(type),
      strength.toFixed(2),
      sql(description),
      sql("active"),
    ];
  });

  const agentSeedId = (n) => `e0000000-0000-4000-8000-${pad(n)}`;
  const agentActorSeedId = (n) => `e1000000-0000-4000-8000-${pad(n)}`;
  const jsonSql = (value) => `'${JSON.stringify(value).replace(/'/g, "''")}'::jsonb`;
  const AGENTS = [
    {
      n: 1,
      definitionId: "organization-coordinator",
      name: "Organization Coordinator",
      description:
        "Organizational intelligence and coordination. Understands the club as a whole and helps people coordinate around shared goals.",
      purpose:
        "Understand the organization as a whole and help people coordinate around shared goals.",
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
    },
    {
      n: 2,
      definitionId: "event-planner",
      name: "Event Planner",
      description:
        "Event planning and coordination. Turns an event objective into an actionable, people-aware plan.",
      purpose: "Turn an event objective into an actionable, people-aware plan.",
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
    },
    {
      n: 3,
      definitionId: "communications-agent",
      name: "Communications Agent",
      description:
        "Organizational communications. Helps the club communicate clearly with the right people.",
      purpose:
        "Help the organization communicate effectively with the right people.",
      capabilities: [
        "Identify appropriate audiences from roles, groups and interests",
        "Draft invitations, updates, reminders and coordination messages",
        "Adapt tone to the intended audience",
        "Explain why a recipient or group is relevant",
        "Draft only — never send external messages",
      ],
      toolCategories: [
        "organization",
        "members",
        "groups",
        "roles",
        "expertise",
        "graph",
      ],
    },
  ];
  const agentValueRows = valuesList(
    AGENTS.map((agent) => [
      sql(agentSeedId(agent.n)),
      sql(ORG),
      sql(agent.name),
      sql(agent.description),
      sql(agent.purpose),
      sql(agent.definitionId),
      sql("active"),
      jsonSql({
        definitionId: agent.definitionId,
        capabilities: agent.capabilities,
        toolCategories: agent.toolCategories,
      }),
    ]),
  );
  const agentActorMap = AGENTS.map(
    (agent) =>
      `('${agentSeedId(agent.n)}'::uuid, '${agentActorSeedId(agent.n)}'::uuid)`,
  ).join(",\n    ");

  const body = `-- Development seed for SwingX Rowing Club.
-- Generated by scripts/generate-graph-seed.mjs. Re-run that script after
-- editing member data; do not hand-edit the graph rows below.
-- Safe to run repeatedly: rows use stable primary keys and upsert on id.
-- Does not create Supabase Auth users, profiles, or login credentials.
--
-- Expected counts after a clean seed:
--   50 people, 50 memberships, 50 human actors
--   3 AI agents, 3 agent actors (53 organizational actors total)
--   7 groups, 89 group memberships
--   12 organizational roles, 17 role assignments
--   18 skills, 127 social relationships
--   45 seeded activities, 4 agent_runs, 1 demo collaboration
--   Agent relationship edges are not seeded. Existing relationship types are
--   human-centric; fabricating ties would invent organizational facts.
--   Interaction history is synthetic demo data appended after the graph rows.

insert into public.organizations (id, name, description, purpose)
values (
  '${ORG}',
  'SwingX Rowing Club',
  'A purpose-driven club coordinating humans and agents around shared goals.',
  'Welcome prospective members and run shared on-water activities.'
)
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  purpose = excluded.purpose,
  updated_at = now();

insert into public.goals (
  id,
  organization_id,
  title,
  description,
  status,
  priority
)
values (
  '${GOAL}',
  '${ORG}',
  'Organize an introductory rowing day',
  'Plan and run an introductory rowing day for 20 prospective members.',
  'active',
  'high'
)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  priority = excluded.priority,
  updated_at = now();

insert into public.initiatives (
  id,
  organization_id,
  goal_id,
  title,
  description,
  status
)
values (
  '${INITIATIVE}',
  '${ORG}',
  '${GOAL}',
  'Introductory Rowing Day',
  'Coordinated workstream for the introductory rowing day.',
  'planned'
)
on conflict (id) do update
set
  goal_id = excluded.goal_id,
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- People (50 fictional demo members)
-- ---------------------------------------------------------------------------

insert into public.people (
  id,
  display_name,
  first_name,
  last_name,
  bio,
  joined_at,
  membership_status,
  is_demo
)
values
${valuesList(peopleRows)}
on conflict (id) do update
set
  display_name = excluded.display_name,
  first_name = excluded.first_name,
  last_name = excluded.last_name,
  bio = excluded.bio,
  joined_at = excluded.joined_at,
  membership_status = excluded.membership_status,
  is_demo = excluded.is_demo,
  updated_at = now();

-- Actors are inserted before memberships so graph node ids stay stable.
insert into public.actors (
  id,
  organization_id,
  actor_type,
  person_id
)
values
${valuesList(actorRows)}
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  actor_type = excluded.actor_type,
  person_id = excluded.person_id;

insert into public.organization_members (
  id,
  organization_id,
  person_id,
  role,
  membership_status
)
values
${valuesList(membershipRows)}
on conflict (id) do update
set
  person_id = excluded.person_id,
  role = excluded.role,
  membership_status = excluded.membership_status;

insert into public.groups (
  id,
  organization_id,
  name,
  slug,
  description
)
values
${valuesList(groupRows)}
on conflict (id) do update
set
  name = excluded.name,
  slug = excluded.slug,
  description = excluded.description,
  updated_at = now();

insert into public.organizational_roles (
  id,
  organization_id,
  name,
  slug,
  description
)
values
${valuesList(roleRows)}
on conflict (id) do update
set
  name = excluded.name,
  slug = excluded.slug,
  description = excluded.description,
  updated_at = now();

insert into public.skills (
  id,
  organization_id,
  name,
  slug,
  kind
)
values
${valuesList(skillRows)}
on conflict (id) do update
set
  name = excluded.name,
  slug = excluded.slug,
  kind = excluded.kind;

insert into public.group_memberships (
  id,
  organization_id,
  group_id,
  person_id
)
values
${valuesList(groupMemRows)}
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  group_id = excluded.group_id,
  person_id = excluded.person_id;

insert into public.organizational_role_assignments (
  id,
  organization_id,
  role_id,
  person_id
)
values
${valuesList(roleAssignRows)}
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  role_id = excluded.role_id,
  person_id = excluded.person_id;

insert into public.person_skills (
  id,
  organization_id,
  person_id,
  skill_id,
  proficiency
)
values
${valuesList(personSkillRows)}
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  person_id = excluded.person_id,
  skill_id = excluded.skill_id,
  proficiency = excluded.proficiency;

insert into public.person_availability (
  id,
  person_id,
  weekday,
  start_time,
  end_time,
  is_available,
  notes
)
values
${valuesList(availRows)}
on conflict (id) do update
set
  person_id = excluded.person_id,
  weekday = excluded.weekday,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  is_available = excluded.is_available,
  notes = excluded.notes;

insert into public.social_relationships (
  id,
  organization_id,
  source_actor_id,
  target_actor_id,
  relationship_type,
  strength,
  description,
  status
)
values
${valuesList(relRows)}
  on conflict (id) do update
set
  organization_id = excluded.organization_id,
  source_actor_id = excluded.source_actor_id,
  target_actor_id = excluded.target_actor_id,
  relationship_type = excluded.relationship_type,
  strength = excluded.strength,
  description = excluded.description,
  status = excluded.status;

-- ---------------------------------------------------------------------------
-- Organizational agents (Ticket 05)
-- Persistent agent records plus actor identities. Re-running this seed must
-- not create duplicate agents or actors. ensure_agent_actor creates an actor
-- on insert; the following update pins that actor to a stable id.
-- ---------------------------------------------------------------------------

insert into public.agents (
  id,
  organization_id,
  name,
  description,
  purpose,
  agent_type,
  status,
  configuration
)
values
${agentValueRows}
on conflict (id) do update
set
  organization_id = excluded.organization_id,
  name = excluded.name,
  description = excluded.description,
  purpose = excluded.purpose,
  agent_type = excluded.agent_type,
  status = excluded.status,
  configuration = excluded.configuration,
  updated_at = now();

update public.actors as actor
set id = mapping.actor_id
from (
  values
    ${agentActorMap}
) as mapping(agent_id, actor_id)
where actor.agent_id = mapping.agent_id
  and actor.id is distinct from mapping.actor_id;
`;

  return {
    sql: body,
    counts: {
      people: PEOPLE.length,
      groups: GROUPS.length,
      roles: ROLES.length,
      roleAssignments: roleAssignRows.length,
      groupMemberships: groupMemRows.length,
      skills: SKILLS.length,
      personSkills: personSkillRows.length,
      availability: availRows.length,
      relationships: relRows.length,
      agents: AGENTS.length,
    },
  };
}

const { sql: seedSql, counts } = buildSeed();
const out = join(__dirname, "..", "supabase", "seed.sql");
writeFileSync(out, `${seedSql.replace(/\s*$/, "\n")}\n${buildInteractionHistorySeed()}`);
console.log(`Wrote ${out}`);
console.log(JSON.stringify(counts, null, 2));
