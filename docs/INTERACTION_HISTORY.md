# Interaction history (Ticket 10 contract)

Ticket 11 visualizes human–agent contributions. It consumes the typed
interaction-history contract introduced by Ticket 10. It does not define a
second backend model or invent UI-only events.

## Contract

Ticket 10’s service event is `InteractionEvent` in
`src/types/organizational-context.ts`:

- `sourceActor` / `targetActor` — who acted and, when recorded, who they
  worked with
- `description` — contribution text
- `isSeededDemoHistory` / `isSimulated`
- `initiativeId` / `collaborationId`
- `occurredAt`

Target participants are stored on activity rows as
`metadata.targetActorType` and `metadata.targetActorId`. Seeded demo history
is `metadata.seeded === true` or `metadata.source === "demo_seed"`.

The UI view model in `src/types/interaction-history.ts` is derived from that
contract:

- pair kind (`human-human` | `human-agent` | `agent-agent`)
- origin (`seeded` | `live`)
- derived `InteractionConnection`s — temporary links from events, never
  lasting social ties

When Ticket 10 exports `listInteractionHistory()` from `src/services`, the UI
loader in `src/lib/interaction-history.ts` uses it directly.

## Current branch

Ticket 10 is not merged into this UI branch. Until it is, the loader maps
existing organizational records onto the same contract:

- Collaboration steps and agent-to-agent handoffs
- `activities` rows through `toInteractionEvent` (including Ticket 10
  `targetActor` metadata when present)
- Live `agent_runs` as single-participant contributions

The adapter does not invent events, seed fake history, or write a second
interaction table. Human–agent and human–human connections appear when
Ticket 10 (or seeded activity metadata) records a `targetActor`.
