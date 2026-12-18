import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GraphEdge, GraphNode } from "@/types/organizational-context";
import {
  availableIntervals,
  coversRequestedRange,
  isAvailableOnDay,
  sharedIntervals,
} from "./availability-windows";
import {
  DEMO_ORGANIZATION_ID,
  organizationContextFromRow,
} from "./context";
import { OrganizationalInputError, DemoOrganizationMissingError } from "./errors";
import {
  assertActorShape,
  collectBoundedSubgraph,
  directionFor,
  edgesWithin,
  labelForActor,
  mutualActorIds,
  spanningEdges,
} from "./graph-model";
import { summarizeContextHealth } from "./health";
import {
  availabilityQuerySchema,
  listMembersSchema,
  pageWindow,
  searchMembersSchema,
  taskQuerySchema,
} from "./inputs";
import { layoutSocialGraph } from "@/lib/graph-layout";
import {
  getOrganizationSocialGraph,
  getOrganizationalSnapshot,
  listMemberProfiles,
  listOrganizationMembers,
  listTasks,
} from "./index";

const DEMO_ID = "a0000000-0000-4000-8000-000000000001";

type Expect<T extends false> = T;
type HasOrganizationId<T> = T extends (...args: infer Args) => unknown
  ? Args extends readonly []
    ? false
    : undefined extends Args[0]
      ? "organizationId" extends keyof NonNullable<Args[0]>
        ? true
        : false
      : Args[0] extends object
        ? "organizationId" extends keyof Args[0]
          ? true
          : false
        : false
  : false;

describe("organization context", () => {
  it("rejects a missing or different organization instead of falling back", () => {
    assert.equal(DEMO_ORGANIZATION_ID, DEMO_ID);
    assert.throws(
      () => organizationContextFromRow(null, DEMO_ID),
      DemoOrganizationMissingError,
    );
    assert.throws(
      () =>
        organizationContextFromRow(
          {
            id: "a0000000-0000-4000-8000-000000000099",
            name: "Other Club",
            description: null,
            purpose: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
          DEMO_ID,
        ),
      DemoOrganizationMissingError,
    );

    const context = organizationContextFromRow(
      {
        id: DEMO_ID,
        name: "SwingX Rowing Club",
        description: "A club",
        purpose: "Row",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      DEMO_ID,
    );
    assert.equal(context.organizationId, DEMO_ID);
    assert.equal(context.name, "SwingX Rowing Club");
  });

  it("does not accept an organization id on service inputs", async () => {
    const checks: [
      Expect<HasOrganizationId<typeof listOrganizationMembers>>,
      Expect<HasOrganizationId<typeof listTasks>>,
      Expect<HasOrganizationId<typeof getOrganizationalSnapshot>>,
      Expect<HasOrganizationId<typeof getOrganizationSocialGraph>>,
      Expect<HasOrganizationId<typeof listMemberProfiles>>,
    ] = [false, false, false, false, false];
    assert.deepEqual(checks, [false, false, false, false, false]);
    assert.equal(
      listMembersSchema.safeParse({ organizationId: DEMO_ID, limit: 10 }).success,
      false,
    );
    assert.equal(
      searchMembersSchema.safeParse({ query: "Helena", organizationId: DEMO_ID })
        .success,
      false,
    );
    assert.equal(
      taskQuerySchema.safeParse({ organizationId: DEMO_ID }).success,
      false,
    );
    assert.equal(
      availabilityQuerySchema.safeParse({
        weekday: "saturday",
        organizationId: DEMO_ID,
      }).success,
      false,
    );
    assert.throws(
      () => pageWindow({ limit: 0 }, 50),
      OrganizationalInputError,
    );
    await assert.rejects(
      () =>
        listOrganizationMembers({
          organizationId: DEMO_ID,
        } as never),
      OrganizationalInputError,
    );
  });
});

describe("availability matching", () => {
  it("does not treat missing availability as available", () => {
    assert.equal(isAvailableOnDay([]), false);
    assert.equal(
      isAvailableOnDay([], { startTime: "09:00:00", endTime: "11:00:00" }),
      false,
    );
    assert.deepEqual(
      sharedIntervals([
        { windows: [] },
        {
          windows: [
            {
              startTime: "08:00:00",
              endTime: "12:00:00",
              isAvailable: true,
            },
          ],
        },
      ]),
      [],
    );
  });

  it("requires the requested range to be covered and honors blocks", () => {
    const morning = [
      { startTime: "07:00:00", endTime: "12:00:00", isAvailable: true },
    ];
    assert.equal(
      coversRequestedRange(morning, { startTime: "09:00:00", endTime: "11:00:00" }),
      true,
    );
    assert.equal(
      coversRequestedRange(morning, { startTime: "11:00:00", endTime: "13:00:00" }),
      false,
    );
    assert.equal(
      isAvailableOnDay(
        [{ startTime: null, endTime: null, isAvailable: false }],
        { startTime: "09:00:00", endTime: "11:00:00" },
      ),
      false,
    );
    assert.equal(
      isAvailableOnDay(
        [
          { startTime: null, endTime: null, isAvailable: true },
          { startTime: "08:00:00", endTime: "12:00:00", isAvailable: false },
        ],
        { startTime: "09:00:00", endTime: "11:00:00" },
      ),
      false,
    );
    assert.deepEqual(availableIntervals(morning), [
      { start: "07:00:00", end: "12:00:00" },
    ]);
  });

  it("intersects overlapping windows for named people", () => {
    assert.deepEqual(
      sharedIntervals([
        {
          windows: [
            { startTime: "07:00:00", endTime: "12:00:00", isAvailable: true },
          ],
        },
        {
          windows: [
            { startTime: "08:00:00", endTime: "16:00:00", isAvailable: true },
          ],
        },
      ]),
      [{ startTime: "08:00:00", endTime: "12:00:00" }],
    );
  });
});

describe("social graph model", () => {
  const coaches: GraphEdge = {
    id: "e1",
    sourceActorId: "coach",
    targetActorId: "athlete",
    relationshipType: "COACHES",
    strength: null,
    description: null,
    status: "active",
    symmetric: false,
  };
  const friends: GraphEdge = {
    id: "e2",
    sourceActorId: "athlete",
    targetActorId: "agent",
    relationshipType: "FRIENDS_WITH",
    strength: 0.5,
    description: null,
    status: "active",
    symmetric: true,
  };

  it("keeps agents as graph nodes beside people", () => {
    const agent: GraphNode = {
      actorId: "agent",
      actorType: "agent",
      label: "Event Planner",
      personId: null,
      agentId: "agent-row",
    };
    const human: GraphNode = {
      actorId: "coach",
      actorType: "human",
      label: "Helena Voss",
      personId: "person",
      agentId: null,
    };

    assert.equal(
      labelForActor({
        actorType: "agent",
        personLabel: null,
        agentLabel: "Event Planner",
      }),
      "Event Planner",
    );
    assert.equal(assertActorShape(agent), true);
    assert.equal(assertActorShape(human), true);
    assert.equal(directionFor(coaches, "coach"), "outgoing");
    assert.equal(directionFor(coaches, "athlete"), "incoming");
    assert.equal(directionFor(friends, "athlete"), "symmetric");
  });

  it("finds mutual neighbors, group bridges, and bounded subgraphs", async () => {
    assert.deepEqual(
      mutualActorIds(new Set(["a", "b", "c"]), new Set(["b", "c", "d"]), new Set(["a"])),
      ["b", "c"],
    );
    assert.deepEqual(
      spanningEdges([coaches, friends], new Set(["coach"]), new Set(["athlete"])).map(
        (edge) => edge.id,
      ),
      ["e1"],
    );
    assert.deepEqual(
      edgesWithin([coaches, friends], new Set(["athlete", "agent"])).map((edge) => edge.id),
      ["e2"],
    );

    const depthOne = await collectBoundedSubgraph({
      rootId: "coach",
      depth: 1,
      maxNodes: 10,
      loadEdges: async (actorIds) =>
        [coaches, friends].filter(
          (edge) =>
            actorIds.includes(edge.sourceActorId) ||
            actorIds.includes(edge.targetActorId),
        ),
    });
    assert.deepEqual(new Set(depthOne.nodeIds), new Set(["coach", "athlete"]));
    assert.equal(depthOne.truncated, false);

    const capped = await collectBoundedSubgraph({
      rootId: "coach",
      depth: 2,
      maxNodes: 2,
      loadEdges: async () => [coaches, friends],
    });
    assert.equal(capped.nodeIds.length, 2);
    assert.equal(capped.truncated, true);
  });

  it("places the social graph deterministically", () => {
    const nodes: GraphNode[] = [
      {
        actorId: "a",
        actorType: "human",
        label: "A",
        personId: "p-a",
        agentId: null,
      },
      {
        actorId: "b",
        actorType: "human",
        label: "B",
        personId: "p-b",
        agentId: null,
      },
    ];
    const first = layoutSocialGraph(nodes, [coaches], { a: "Board", b: "Crew" });
    const second = layoutSocialGraph(nodes, [coaches], { a: "Board", b: "Crew" });
    assert.deepEqual(first, second);
    assert.ok(first.a && first.b);
    assert.notEqual(first.a.x, first.b.x);
  });
});

describe("context health summary", () => {
  it("distinguishes a missing organization from a failed check", () => {
    assert.equal(summarizeContextHealth(false, []), "unavailable");
    assert.equal(
      summarizeContextHealth(true, [{ name: "members", ok: true, detail: "50 members" }]),
      "ok",
    );
    assert.equal(
      summarizeContextHealth(true, [{ name: "members", ok: false, detail: "0 members" }]),
      "degraded",
    );
  });
});
