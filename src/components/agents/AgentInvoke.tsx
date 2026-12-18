"use client";

import { useActionState } from "react";
import { invokeOrganizationalAgent } from "@/app/agents/actions";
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

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2">
          <span className="text-xs uppercase tracking-[0.18em] text-muted">Request</span>
          <textarea
            name="input"
            required
            rows={5}
            maxLength={4000}
            defaultValue={suggestedPrompt}
            disabled={pending}
            className="min-h-[8rem] rounded-2xl border border-line bg-ocean-900/70 px-3 py-2 text-sm leading-6 text-foam outline-none ring-turquoise/40 placeholder:text-muted focus:ring-2 disabled:opacity-60"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full border border-line bg-foam/10 px-4 py-2 text-sm text-foam hover:bg-foam/15 disabled:opacity-60"
        >
          {pending ? "Working…" : "Ask this agent"}
        </button>
      </form>

      {pending ? (
        <p className="text-sm text-muted" role="status">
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
      <p className="text-xs uppercase tracking-[0.18em] text-muted">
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
        <div>
          <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Tool activity</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {result.toolCalls.map((call) => (
              <li key={call.id} className="text-xs text-mist">
                <span className="font-medium text-foam">{call.name}</span>
                <span className="text-muted">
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
