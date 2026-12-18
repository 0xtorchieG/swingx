"use client";

import { useActionState } from "react";
import { invokeOrganizationalAgent } from "@/app/agents/actions";
import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AgentInvocationView } from "@/agents/organizational/public";

export function AgentInvoke({
  definitionId,
  suggestedPrompt,
}: {
  definitionId: string;
  suggestedPrompt: string;
}) {
  const [result, formAction, pending] = useActionState<
    AgentInvocationView | null,
    FormData
  >(invokeOrganizationalAgent.bind(null, definitionId), null);

  const presence = pending
    ? "working"
    : result?.status === "failed" || result?.status === "cancelled"
      ? "error"
      : result
        ? "completed"
        : "idle";

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <AgentCharacter
            character={resolveAgentCharacter({ definitionId })}
            presence={presence}
            size="md"
          />
          <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {pending ? "Working" : "Request"}
          </span>
        </div>
        <label className="flex flex-col gap-2">
          <span className="sr-only">Request</span>
          <Textarea
            name="input"
            required
            rows={5}
            maxLength={4000}
            defaultValue={suggestedPrompt}
            disabled={pending}
            className="min-h-[8rem]"
          />
        </label>
        <Button type="submit" disabled={pending} className="w-fit">
          {pending ? "Working…" : "Ask this agent"}
        </Button>
      </form>

      {pending ? (
        <p className="text-sm text-muted-foreground" role="status">
          The agent is reading organizational context. This stays on the server.
        </p>
      ) : null}

      {result ? <InvocationResult result={result} /> : null}
    </div>
  );
}

function InvocationResult({ result }: { result: AgentInvocationView }) {
  const failed = result.status === "failed" || result.status === "cancelled";

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line px-4 py-4" aria-live="polite">
      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
        {failed ? "Did not finish" : "Response"} · {result.status}
        {result.iterations > 0 ? ` · ${result.iterations} steps` : ""}
      </p>
      {result.error ? (
        <p className="text-sm leading-6 text-coral">{result.error.message}</p>
      ) : null}
      {result.response ? (
        <div className="whitespace-pre-wrap text-sm leading-6 text-mist">{result.response}</div>
      ) : null}
      {result.toolCalls.length > 0 ? (
        <div>
          <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Tool activity</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {result.toolCalls.map((call) => (
              <li key={call.id} className="text-xs text-mist">
                <span className="font-medium text-foam">{call.name}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {call.status} · {call.durationMs}ms
                </span>
                {call.error ? <span className="text-coral"> · {call.error.message}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
