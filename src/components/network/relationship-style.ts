import type { SocialRelationshipType } from "@/types/organization";

export const RELATIONSHIP_STYLE: Record<
  SocialRelationshipType,
  { color: string; dashed: boolean; width: number }
> = {
  FRIENDS_WITH: { color: "#7ec8c0", dashed: false, width: 1.2 },
  MENTORS: { color: "#e07a5f", dashed: false, width: 1.6 },
  COACHES: { color: "#f0a28c", dashed: false, width: 1.8 },
  TRAINS_WITH: { color: "#6ee0d4", dashed: false, width: 1.4 },
  COLLABORATES_WITH: { color: "#e9c46a", dashed: false, width: 1.3 },
  BOAT_MATES_WITH: { color: "#2fbfb0", dashed: false, width: 2 },
  INTRODUCED_BY: { color: "#8aa8a3", dashed: true, width: 1 },
};

export const RELATIONSHIP_LEGEND: Array<{
  type: SocialRelationshipType;
  label: string;
}> = [
  { type: "BOAT_MATES_WITH", label: "Boat mates" },
  { type: "TRAINS_WITH", label: "Trains with" },
  { type: "COACHES", label: "Coaches" },
  { type: "MENTORS", label: "Mentors" },
  { type: "COLLABORATES_WITH", label: "Collaborates" },
  { type: "FRIENDS_WITH", label: "Friends" },
  { type: "INTRODUCED_BY", label: "Introduced by" },
];
