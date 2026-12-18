export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now() {
    return new Date();
  },
};

export class FakeClock implements Clock {
  private currentMs: number;

  constructor(current: Date | number = new Date("2026-01-01T00:00:00.000Z")) {
    this.currentMs = typeof current === "number" ? current : current.getTime();
  }

  now(): Date {
    return new Date(this.currentMs);
  }

  advance(ms: number): void {
    this.currentMs += ms;
  }

  set(next: Date | number): void {
    this.currentMs = typeof next === "number" ? next : next.getTime();
  }
}
