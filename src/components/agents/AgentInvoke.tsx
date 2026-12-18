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
  title = "Ask this agent",
  prompt = "What would you like help with?",
  actionLabel = "Ask this agent",
}: {
  definitionId: string;
  suggestedPrompt: string;
  title?: string;
  prompt?: string;
  actionLabel?: string;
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
          <div>
            <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {pending ? "Working through the organization now." : prompt}
            </p>
          </div>
        </div>
        <label className="flex flex-col gap-2">
          <span className="sr-only">{prompt}</span>
          <Textarea
            name="input"
            required
            rows={5}
            maxLength={4000}
            defaultValue={suggestedPrompt}
            placeholder={prompt}
            disabled={pending}
            className="min-h-36 text-base"
          />
        </label>
        <Button type="submit" disabled={pending} className="w-fit">
          {pending ? "Working…" : actionLabel}
        </Button>
      </form>

      {pending ? (
        <p className="text-sm text-muted-foreground" role="status">
          Reading the organization and preparing a response.
        </p>
      ) : null}

      {result ? <InvocationResult result={result} /> : null}
    </div>
  );
}

function InvocationResult({ result }: { result: AgentInvocationView }) {
  const failed = result.status === "failed" || result.status === "cancelled";

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4" aria-live="polite">
      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
        {failed ? "Did not finish" : "Response"} · {result.status}
        {result.iterations > 0 ? ` · ${result.iterations} steps` : ""}
      </p>
      {result.purposeAlignment && result.purposeAlignment.outcome !== "aligned" ? (
        <p className="text-sm leading-6 text-sand">
          {result.purposeAlignment.outcome === "adjacent"
            ? "This is close to the club's current focus. The answer stays tied to our rowing purpose."
            : result.purposeAlignment.outcome === "unclear"
              ? "This needs a clearer link to the club's current goals before substantial work can start."
              : "This sits outside the club's current purpose."}
        </p>
      ) : null}
      {result.error ? (
        <p className="text-sm leading-6 text-coral">{result.error.message}</p>
      ) : null}
      {result.response ? (
        <div className="whitespace-pre-wrap text-sm leading-6 text-mist">{result.response}</div>
      ) : null}
      {result.toolCalls.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Tool activity
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {result.toolCalls.map((call) => (
              <li key={call.id} className="text-xs text-mist">
                <span className="font-medium text-foreground">{call.name}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {call.status} · {call.durationMs}ms
                </span>
                {call.error ? <span className="text-coral"> · {call.error.message}</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
