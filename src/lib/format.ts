import type { SkillKind, SocialRelationshipType } from "@/types/organization";
import type { AvailabilityWindow } from "@/types/organizational-context";

export const RELATIONSHIP_LABELS: Record<SocialRelationshipType, string> = {
  FRIENDS_WITH: "Friends with",
  MENTORS: "Mentors",
  COACHES: "Coaches",
  TRAINS_WITH: "Trains with",
  COLLABORATES_WITH: "Collaborates with",
  BOAT_MATES_WITH: "Boat mates with",
  INTRODUCED_BY: "Introduced by",
};

export const RELATIONSHIP_SHORT_LABELS: Record<SocialRelationshipType, string> = {
  FRIENDS_WITH: "Friends",
  MENTORS: "Mentors",
  COACHES: "Coaches",
  TRAINS_WITH: "Trains with",
  COLLABORATES_WITH: "Collaborates",
  BOAT_MATES_WITH: "Boat mates",
  INTRODUCED_BY: "Introduced",
};

const WEEKDAY_SHORT: Record<AvailabilityWindow["weekday"], string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

export function formatRelationshipType(type: SocialRelationshipType): string {
  return RELATIONSHIP_LABELS[type];
}

export function formatTime(value: string | null): string | null {
  if (!value) {
    return null;
  }

  return value.slice(0, 5);
}

export function formatAvailabilitySummary(input: {
  recorded: boolean;
  windows: AvailabilityWindow[];
}): string {
  if (!input.recorded) {
    return "No availability recorded";
  }

  const open = input.windows.filter((window) => window.isAvailable);
  const blocked = input.windows.filter((window) => !window.isAvailable);

  if (open.length === 0 && blocked.length > 0) {
    return "Recorded as unavailable on listed days";
  }

  if (open.length === 0) {
    return "No availability recorded";
  }

  return open
    .map((window) => {
      const day = WEEKDAY_SHORT[window.weekday];
      const start = formatTime(window.startTime);
      const end = formatTime(window.endTime);

      if (start && end) {
        return `${day} ${start}–${end}`;
      }

      return day;
    })
    .join(" · ");
}

export function formatSkillKind(kind: SkillKind): string {
  return kind === "expertise" ? "Expertise" : "Interest";
}

export function membershipLabel(status: "active" | "inactive" | "invited"): string {
  if (status === "active") {
    return "Active";
  }

  if (status === "invited") {
    return "Invited";
  }

  return "Inactive";
}
