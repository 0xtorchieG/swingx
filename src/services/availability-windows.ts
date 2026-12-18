import type { Weekday } from "@/types/organization";
import type { TimeInterval } from "@/types/organizational-context";

const DAY_START = "00:00:00";
const DAY_END = "24:00:00";

export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const satisfies readonly Weekday[];

export interface TimeWindow {
  weekday?: Weekday;
  startTime: string | null;
  endTime: string | null;
  isAvailable: boolean;
}

interface ClosedInterval {
  start: string;
  end: string;
}

function normalizeWindow(window: TimeWindow): ClosedInterval {
  return {
    start: window.startTime ?? DAY_START,
    end: window.endTime ?? DAY_END,
  };
}

function mergeIntervals(intervals: readonly ClosedInterval[]): ClosedInterval[] {
  const sorted = intervals
    .filter((interval) => interval.start < interval.end)
    .sort((left, right) =>
      left.start < right.start
        ? -1
        : left.start > right.start
          ? 1
          : left.end < right.end
            ? -1
            : 1,
    );
  const merged: ClosedInterval[] = [];

  for (const interval of sorted) {
    const last = merged[merged.length - 1];

    if (!last || interval.start > last.end) {
      merged.push({ ...interval });
    } else if (interval.end > last.end) {
      last.end = interval.end;
    }
  }

  return merged;
}

function intersectIntervals(
  left: readonly ClosedInterval[],
  right: readonly ClosedInterval[],
): ClosedInterval[] {
  const result: ClosedInterval[] = [];

  for (const first of left) {
    for (const second of right) {
      const start = first.start > second.start ? first.start : second.start;
      const end = first.end < second.end ? first.end : second.end;

      if (start < end) {
        result.push({ start, end });
      }
    }
  }

  return mergeIntervals(result);
}

function subtractIntervals(
  base: readonly ClosedInterval[],
  cuts: readonly ClosedInterval[],
): ClosedInterval[] {
  let current = mergeIntervals(base);

  for (const cut of mergeIntervals(cuts)) {
    const next: ClosedInterval[] = [];

    for (const interval of current) {
      if (cut.end <= interval.start || cut.start >= interval.end) {
        next.push(interval);
        continue;
      }

      if (cut.start > interval.start) {
        next.push({ start: interval.start, end: cut.start });
      }

      if (cut.end < interval.end) {
        next.push({ start: cut.end, end: interval.end });
      }
    }

    current = next;
  }

  return current;
}

export function availableIntervals(windows: readonly TimeWindow[]): ClosedInterval[] {
  const positive = windows
    .filter((window) => window.isAvailable)
    .map(normalizeWindow);
  const negative = windows
    .filter((window) => !window.isAvailable)
    .map(normalizeWindow);

  return subtractIntervals(mergeIntervals(positive), mergeIntervals(negative));
}

export function coversRequestedRange(
  windows: readonly TimeWindow[],
  requested: TimeInterval,
): boolean {
  return availableIntervals(windows).some(
    (interval) =>
      interval.start <= requested.startTime &&
      interval.end >= requested.endTime,
  );
}

export function isAvailableOnDay(
  windows: readonly TimeWindow[],
  requested?: TimeInterval,
): boolean {
  if (!requested) {
    return availableIntervals(windows).length > 0;
  }

  return coversRequestedRange(windows, requested);
}

export function toTimeIntervals(intervals: readonly ClosedInterval[]): TimeInterval[] {
  return intervals.map((interval) => ({
    startTime: interval.start,
    endTime: interval.end,
  }));
}

export function sharedIntervals(
  people: readonly { windows: readonly TimeWindow[] }[],
): TimeInterval[] {
  if (people.length < 2) {
    return [];
  }

  let shared: ClosedInterval[] | undefined;

  for (const person of people) {
    const available = availableIntervals(person.windows);
    shared =
      shared === undefined ? available : intersectIntervals(shared, available);
  }

  return toTimeIntervals(shared ?? []);
}
