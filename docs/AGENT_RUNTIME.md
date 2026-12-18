# Agent runtime

Ticket 04 implements the SwingX agent execution engine. It can run a typed agent definition against Grok, execute only registered tools, and record the lifecycle of each run.

This ticket does **not** implement specialized organizational agents. Ticket 05 will register those agents on top of this runtime.

## Architecture

Agents decide what should happen. Tools expose specific capabilities. Services implement business operations. Supabase remains the system of record.

```mermaid
flowchart TD
  Caller["Caller (server-side)"] --> Execute["executeAgent()"]
  Execute --> Registry["Agent registry"]
  Execute --> Persist["Persistence adapter"]
  Execute --> Loop["Tool-calling loop"]
  Loop --> Provider["Model provider"]
  Provider --> XAI["xAI Grok API"]
  Loop --> Tools["Tool registry"]
  Tools --> Tool["Authorized tool handler"]
  Tool --> Services["Business services (Ticket 03 / 05)"]
  Services --> DB[(Supabase)]
```

The runtime never queries Supabase tables, never executes generated SQL or JavaScript, and never exposes `XAI_API_KEY` to the browser. All model calls are server-side.

## Provider abstraction

Provider-neutral types live in `src/agents/providers/`. Agent definitions and tools depend on those types, not on xAI request payloads.

`ModelProvider.complete(request)` accepts:

- system, user, assistant, and tool messages
- JSON-schema tool definitions
- optional temperature, token limit, timeout, and abort signal

It returns assistant text, tool calls, finish reason, and token usage.

Only xAI is implemented now. A later provider can satisfy the same interface without changing agent definitions.

## xAI integration

The xAI adapter uses the official OpenAI-compatible SDK (`openai`) against the current SpaceXSI API:

| Setting | Value | Source |
| --- | --- | --- |
| Environment variable | `XAI_API_KEY` | `.env.example`, [Grok API quickstart](https://docs.grok.com/developers/quickstart) |
| Base URL | `https://api.grok.com/v1` | [Grok API quickstart](https://docs.grok.com/developers/quickstart) |
| Default model | `grok-4.7` | [Grok models](https://docs.grok.com/developers/models) |
| Protocol | Responses API (`client.responses.create`) | [Function calling](https://docs.grok.com/developers/tools/function-calling) |

Optional overrides:

- `XAI_MODEL`
- `XAI_BASE_URL`

The adapter maps runtime messages onto Responses API `instructions`, `input`, and `tools`. Function tools use `{ type: "function", name, description, parameters }`. Tool results are returned as `function_call_output` items keyed by `call_id`.

Chat Completions remains available on the API but is deprecated by xAI. This runtime uses the Responses API.

## Agent definitions

Definitions are data, not the engine. `defineAgent()` creates a reusable definition:

- stable `id`
- display `name` and `description`
- system `instructions`
- model provider, model id, optional temperature and max output tokens
- permitted tool identifiers
- `maxIterations` and `timeoutMs`
- optional Zod `outputSchema`

Register definitions on an `AgentRegistry`. The same `executeAgent()` engine can run any registered definition.

`src/agents/fixtures/runtime-probe.ts` is a test fixture only. It is not an organizational agent.

## Tool registry

Tools live in `src/lib/tools/`. A tool has:

- a stable name (`[a-zA-Z0-9_-]+`)
- a description
- a Zod input schema
- an execution handler
- optional metadata

The runtime converts the Zod schema to JSON Schema for the model. Arguments are validated before the handler runs. Outputs are JSON-serialized. Handlers are independently testable through `executeTool()`.

Agents may only call tools listed on their definition **and** registered in the `ToolRegistry`. Unknown or unauthorized tool names fail the execution. Invalid arguments and handler errors are returned to the model as tool results so it can recover.

The runtime never executes arbitrary model-generated functions.

## Tool-calling lifecycle

1. Receive `executeAgent({ agentId, input, context })`.
2. Resolve the agent definition.
3. Validate input and open an execution record (`pending` → `running`).
4. Build system and user messages. If the caller supplied `organizationalContext`, append it as facts.
5. Send messages and authorized tool definitions to the provider.
6. If the model returns text, validate optional output schema and complete.
7. If the model returns tool calls, validate each name and arguments.
8. Execute matching registered tools **sequentially**.
9. Append tool results to the conversation and continue.
10. Stop on final text, cancellation, provider error, iteration limit, or duration limit.

Multiple tool calls in one model response are supported. They run one after another, not in parallel.

Safeguards:

- maximum model iterations
- maximum execution duration
- Zod validation
- unknown-tool rejection
- malformed provider response handling
- abort signal cancellation
- no infinite loop

## Execution lifecycle and persistence

Runtime statuses:

`pending` → `running` → `completed` | `failed` | `cancelled`

`executeAgent()` returns:

- execution id and agent id
- status and timestamps
- final response / parsed output
- tool calls and results
- error information
- provider, model, token usage, iteration count

Persistence is an interface (`ExecutionPersistence`). The engine does not talk to database tables. Tests and local development use `MemoryExecutionPersistence`.

### `agent_runs` mapping

Ticket 01 created `public.agent_runs` as one row per complete run. A later service can implement `ExecutionPersistence` and insert through business logic.

`mapExecutionToAgentRunInsert()` translates a runtime record into the current table shape:

| Runtime field | `agent_runs` column |
| --- | --- |
| execution id | `id` |
| `context.organizationId` | `organization_id` (required) |
| `context.databaseAgentId` | `agent_id` (UUID FK to `agents`) |
| first tool name | `tool_name` |
| input, model, iterations, tool calls | `attempt` JSON |
| response, output, usage | `outcome` JSON |
| runtime status | `queued` / `running` / `succeeded` / `failed` / `cancelled` |
| error message | `error_message` |
| timestamps | `started_at`, `completed_at` |

Gaps left for a coordinated later change (this ticket does not alter migrations):

- `organization_id` is required. Runtime-only fixture runs cannot be written to the table.
- `agent_id` must be a UUID in `agents`. Definition ids such as `runtime-probe` are not database keys.
- There are no dedicated columns for provider, model, token usage, or iteration count. Those values belong in `attempt` / `outcome`.
- Individual tool calls are not child rows. Ticket 01 stores them in JSON.
- `awaiting_approval` is unused until human approval work.
- Members can read runs; writes are service-role only. The future adapter belongs in `src/services/`, not in the runtime.

## Error handling

Typed `AgentRuntimeError` codes:

- `missing_api_key`
- `invalid_provider_config`
- `provider_timeout`
- `provider_rate_limit`
- `provider_api_error`
- `invalid_model_response`
- `malformed_tool_arguments`
- `unknown_tool`
- `tool_execution_failure`
- `max_iterations_reached`
- `max_duration_reached`
- `persistence_failure`
- `unknown_agent`
- `invalid_input`
- `cancelled`
- `output_validation_failed`

Public errors expose `code` and `message` only. Cause objects stay off the returned result. Secrets are never included.

## Observability

Structured logs use `createConsoleAgentLogger()`. Events include execution id, agent id, provider, model, status, iteration count, tool name, duration, token-related counts where present, and error codes.

Logs never include API keys, environment variables, or credential-like fields. Matching keys are replaced with `[redacted]`.

## Public API

```ts
import { createAgentRuntime, defineAgent } from "@/agents";
import { ToolRegistry, createTool } from "@/lib/tools";

const runtime = createAgentRuntime({
  agents: new AgentRegistry().register(definition),
  tools: new ToolRegistry().register(tool),
  provider, // inject in tests; production uses xAI from env
});

const result = await runtime.executeAgent({
  agentId: "runtime-probe",
  input: "Ping.",
  context: {
    organizationId,
    databaseAgentId,
    organizationalContext, // opaque snapshot from Ticket 03
  },
});
```

Callers do not use the OpenAI or xAI clients directly.

## How Ticket 05 will register specialized agents

Ticket 05 should:

1. Create definitions with `defineAgent()` for each organizational responsibility.
2. Register them on an `AgentRegistry`.
3. Register only the tools those agents are allowed to use.
4. Call `executeAgent()` from server-side application code.
5. Persist runs through a service that implements `ExecutionPersistence` once organization and agent UUIDs exist.

Do not put business rules in the runtime or tool-calling loop.

## How tools will consume Ticket 03 services

Ticket 03 owns organizational services. Tools should call those services from their handlers:

```ts
createTool({
  name: "list_upcoming_events",
  description: "List events for the current organization.",
  inputSchema: z.object({}),
  async execute(_input, context) {
    if (!context.organizationId) {
      throw new Error("organizationId is required.");
    }
    return eventService.listUpcoming(context.organizationId);
  },
});
```

The runtime may also pass an opaque `organizationalContext` snapshot supplied by the caller. Tools and prompts must treat missing data as missing. They must not query Supabase themselves.

## Tests

`pnpm test` runs Vitest with a scripted provider. Tests do not require `XAI_API_KEY`.

An optional live check exists at `src/agents/__tests__/xai.smoke.test.ts`. Run it only with:

```bash
RUN_XAI_SMOKE=1 pnpm test src/agents/__tests__/xai.smoke.test.ts
```

Never commit the API key.

## Shared collaborations (Ticket 06)

Individual agents still run through `executeAgent()`. Multi-agent work is a **collaboration**, not a recursive tool call.

```
UI / server action
  → CollaborationOrchestrator
    → executeAgent() for the next step only
      → tools → services → Supabase
    → persist step, artifact, proposed work items
```

- Orchestration lives in `src/agents/collaboration/`. Persistence writes go through `src/services/collaborations.ts`.
- Agents keep their own identity, instructions and tool allowlists. They cannot invoke other agents.
- Sequential handoffs pass bounded prior artifacts in the next agent's prompt.
- Shared artifacts are typed JSON (`organizational_brief`, `event_plan`, `responsibility_proposals`, `communications_draft`, `consolidated_plan`).
- Work items are stored as `status = proposed`. They are not `tasks`, assignments, or approvals.
- A failed step is visible. Retry re-runs only that step and keeps earlier artifacts.

The demonstration workflow is `introductory-rowing-day` on `/collaborate`.
