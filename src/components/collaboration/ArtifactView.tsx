import type { ReactNode } from "react";
import { AgentCharacter, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { Badge } from "@/components/ui/badge";
import {
  ARTIFACT_SCHEMAS,
} from "@/agents/collaboration/schemas";
import type { CollaborationArtifactType } from "@/types/collaboration";
import type {
  CommunicationsDraft,
  ConsolidatedPlan,
  EventPlan,
  OrganizationalBrief,
  ResponsibilityProposals,
} from "@/agents/collaboration/schemas";

const ARTIFACT_TONE: Record<CollaborationArtifactType, string> = {
  organizational_brief: "border-l-chart-1",
  event_plan: "border-l-coral",
  responsibility_proposals: "border-l-sand",
  communications_draft: "border-l-lavender",
  consolidated_plan: "border-l-teal",
};

export function ArtifactView({
  type,
  payload,
  agentName,
  agentDefinitionId,
}: {
  type: CollaborationArtifactType;
  payload: Record<string, unknown>;
  agentName: string;
  agentDefinitionId: string;
}) {
  const character = resolveAgentCharacter({
    definitionId: agentDefinitionId,
    name: agentName,
  });
  const parsed = ARTIFACT_SCHEMAS[type].safeParse(payload);

  return (
    <article className={`panel rounded-2xl border-l-4 p-6 ${ARTIFACT_TONE[type]}`}>
      <div className="flex items-start gap-3">
        <AgentCharacter character={character} size="md" />
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            {labelFor(type)}
          </p>
          <p className="mt-1 text-sm text-foreground">{agentName}</p>
        </div>
      </div>
      <div className="mt-5">
        {parsed.success ? (
          <ParsedArtifact payload={parsed.data} />
        ) : (
          <ReadableFallback payload={payload} />
        )}
      </div>
    </article>
  );
}

function ParsedArtifact({
  payload,
}: {
  payload:
    | OrganizationalBrief
    | EventPlan
    | ResponsibilityProposals
    | CommunicationsDraft
    | ConsolidatedPlan;
}) {
  if (payload.artifactType === "organizational_brief") {
    return <BriefView brief={payload} />;
  }

  if (payload.artifactType === "event_plan") {
    return <EventPlanView plan={payload} />;
  }

  if (payload.artifactType === "responsibility_proposals") {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm leading-6 text-mist">{payload.note}</p>
        <ResponsibilityList items={payload.responsibilities} />
      </div>
    );
  }

  if (payload.artifactType === "communications_draft") {
    return <CommunicationsView draft={payload} />;
  }

  return <ConsolidatedView plan={payload} />;
}

function BriefView({ brief }: { brief: OrganizationalBrief }) {
  const context = brief.organizationalContext;

  return (
    <div className="flex flex-col gap-5 text-sm leading-6">
      <p className="text-base leading-7 text-foreground">{brief.briefForEventPlanner}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        <ContextItem label="Goal" value={context.goal} />
        <ContextItem label="Initiative" value={context.initiative} />
      </dl>
      <ChipRow label="Relevant groups" items={context.relevantGroups} />
      <ChipRow label="Relevant roles" items={context.relevantRoles} />
      {context.relevantPeople.length > 0 ? (
        <section>
          <SectionLabel>People the record names</SectionLabel>
          <ul className="mt-2 flex flex-col gap-2">
            {context.relevantPeople.map((person) => (
              <li key={person.name}>
                <span className="font-medium text-foreground">{person.name}</span>
                <span className="text-muted-foreground"> — {person.why}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <TrustLists
        facts={brief.facts}
        recommendations={brief.recommendations}
        assumptions={brief.assumptions}
        missing={brief.missingInformation}
        extraTitle="Coordination risks"
        extra={brief.coordinationRisks}
      />
    </div>
  );
}

function EventPlanView({ plan }: { plan: EventPlan }) {
  const outline = plan.outline;

  return (
    <div className="flex flex-col gap-5 text-sm leading-6">
      <div>
        <h3 className="text-lg font-semibold tracking-tight text-foreground">{outline.title}</h3>
        <p className="mt-2 text-mist">{outline.purpose}</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <ContextItem label="Format" value={outline.format} />
        <ContextItem label="Capacity" value={outline.capacity} />
        <ContextItem label="Suggested timing" value={outline.suggestedTiming} />
        <ContextItem label="Venue approach" value={outline.suggestedVenueApproach} />
      </dl>
      <StringList title="Safety considerations" items={outline.safetyConsiderations} />
      <ResponsibilityList items={plan.responsibilities} />
      <TrustLists
        facts={plan.facts}
        recommendations={plan.proposals}
        assumptions={plan.assumptions}
        missing={plan.missingEventInformation}
      />
    </div>
  );
}

function CommunicationsView({ draft }: { draft: CommunicationsDraft }) {
  return (
    <div className="flex flex-col gap-5 text-sm leading-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="border-dashed border-lavender text-lavender">
          Draft — not sent
        </Badge>
        {draft.publicAudience.supportedByOrganizationalInformation ? (
          <Badge variant="outline">Audience grounded in club records</Badge>
        ) : (
          <Badge variant="outline" className="text-warning">
            Audience not fully supported by records
          </Badge>
        )}
      </div>
      <p className="text-mist">{draft.audienceRationale}</p>
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {draft.publicAudience.description}
      </p>
      <blockquote className="whitespace-pre-wrap rounded-2xl border border-border bg-secondary/50 px-4 py-4 text-foreground">
        {draft.invitationDraft}
      </blockquote>
      {draft.internalReviewers.length > 0 ? (
        <section>
          <SectionLabel>Suggested reviewers</SectionLabel>
          <ul className="mt-2 flex flex-col gap-1">
            {draft.internalReviewers.map((person) => (
              <li key={person.name}>
                <span className="text-foreground">{person.name}</span>
                <span className="text-muted-foreground"> — {person.why}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <TrustLists
        facts={draft.facts}
        recommendations={draft.proposals}
        assumptions={draft.assumptions}
        missing={draft.missingInformation}
        extraTitle="Details deliberately left out"
        extra={draft.inventedDetailsAvoided}
      />
    </div>
  );
}

function ConsolidatedView({ plan }: { plan: ConsolidatedPlan }) {
  return (
    <div className="flex flex-col gap-6 text-sm leading-6">
      <section>
        <SectionLabel>Objective and context</SectionLabel>
        <p className="mt-2 text-base leading-7 text-foreground">{plan.objectiveAndContext}</p>
      </section>
      <section>
        <SectionLabel>Event proposal</SectionLabel>
        <p className="mt-2 whitespace-pre-wrap text-mist">{plan.eventProposal}</p>
      </section>
      <ResponsibilityList items={plan.suggestedResponsibilities} />
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <SectionLabel>Communications draft</SectionLabel>
          <Badge variant="outline" className="border-dashed border-lavender text-lavender">
            Not sent
          </Badge>
        </div>
        <blockquote className="mt-2 whitespace-pre-wrap rounded-2xl border border-border bg-secondary/50 px-4 py-4 text-foreground">
          {plan.communicationsDraft}
        </blockquote>
      </section>
      <div className="grid gap-3 md:grid-cols-3">
        <Contribution
          title="Coordinator"
          character="coordinator"
          body={plan.specialistContributionsPreserved.coordinator}
        />
        <Contribution
          title="Event Planner"
          character="planner"
          body={plan.specialistContributionsPreserved.eventPlanner}
        />
        <Contribution
          title="Communications"
          character="communications"
          body={plan.specialistContributionsPreserved.communications}
        />
      </div>
      <TrustLists
        facts={plan.facts}
        recommendations={plan.proposals}
        assumptions={plan.assumptions}
        missing={plan.missingInformation}
      />
      <StringList title="Outstanding decisions" items={plan.outstandingDecisions} />
      <StringList title="Recommended next steps" items={plan.recommendedNextSteps} />
    </div>
  );
}

function Contribution({
  title,
  character,
  body,
}: {
  title: string;
  character: "coordinator" | "planner" | "communications";
  body: string;
}) {
  return (
    <div className="rounded-2xl border border-border px-4 py-3">
      <div className="flex items-center gap-2">
        <AgentCharacter character={character} size="sm" />
        <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      </div>
      <p className="mt-2 text-sm leading-6 text-mist">{body}</p>
    </div>
  );
}

function ResponsibilityList({
  items,
}: {
  items: Array<{
    role: string;
    description: string;
    suggestedPerson: string | null;
    rationale: string;
    availabilityNote: string | null;
  }>;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section>
      <SectionLabel>Suggested responsibilities</SectionLabel>
      <ul className="mt-3 flex flex-col gap-3">
        {items.map((item, index) => (
          <li key={`${item.role}-${item.suggestedPerson ?? "open"}-${index}`} className="rounded-xl border border-dashed border-sand/50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-foreground">{item.role}</p>
              <Badge variant="outline" className="border-dashed border-sand/70 text-sand">
                Proposal
              </Badge>
            </div>
            <p className="mt-1 text-mist">{item.description}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {item.suggestedPerson
                ? `Suggested person: ${item.suggestedPerson}. Not assigned.`
                : "No person suggested. Not assigned."}
            </p>
            <p className="mt-1 text-mist">{item.rationale}</p>
            {item.availabilityNote ? (
              <p className="mt-1 text-xs text-muted-foreground">{item.availabilityNote}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TrustLists({
  facts,
  recommendations,
  assumptions,
  missing,
  extraTitle,
  extra,
}: {
  facts: string[];
  recommendations: string[];
  assumptions: string[];
  missing: string[];
  extraTitle?: string;
  extra?: string[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TrustBlock title="Verified facts" tone="text-teal" items={facts} />
      <TrustBlock title="Recommendations" tone="text-primary" items={recommendations} />
      <TrustBlock title="Assumptions" tone="text-warning" items={assumptions} />
      <TrustBlock title="Missing information" tone="text-coral" items={missing} />
      {extra && extraTitle ? (
        <TrustBlock title={extraTitle} tone="text-sand" items={extra} />
      ) : null}
    </div>
  );
}

function TrustBlock({
  title,
  tone,
  items,
}: {
  title: string;
  tone: string;
  items: string[];
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section>
      <p className={`text-xs uppercase tracking-[0.16em] ${tone}`}>{title}</p>
      <ul className="mt-2 flex flex-col gap-1.5 text-mist">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function StringList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section>
      <SectionLabel>{title}</SectionLabel>
      <ul className="mt-2 flex flex-col gap-1.5 text-mist">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function ContextItem({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-xl bg-secondary/70 px-3 py-2">
      <dt className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value ?? "Not recorded"}</dd>
    </div>
  );
}

function ChipRow({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section>
      <SectionLabel>{label}</SectionLabel>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item}>
            <Badge variant="secondary">{item}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">{children}</p>;
}

function ReadableFallback({ payload }: { payload: Record<string, unknown> }) {
  const entries = Object.entries(payload).filter(([key]) => key !== "artifactType");

  return (
    <div className="flex flex-col gap-3 text-sm leading-6">
      {entries.map(([key, value]) => (
        <section key={key}>
          <SectionLabel>{humanize(key)}</SectionLabel>
          <div className="mt-1 text-mist">{renderValue(value)}</div>
        </section>
      ))}
    </div>
  );
}

function renderValue(value: unknown): ReactNode {
  if (typeof value === "string") {
    return <p className="whitespace-pre-wrap">{value}</p>;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return <p>{String(value)}</p>;
  }

  if (Array.isArray(value)) {
    const strings = value.filter((item): item is string => typeof item === "string");

    if (strings.length === value.length) {
      return (
        <ul className="flex flex-col gap-1">
          {strings.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    }

    return <p className="text-muted-foreground">Structured list recorded with this artifact.</p>;
  }

  if (value && typeof value === "object") {
    return <p className="text-muted-foreground">Additional structured detail recorded with this artifact.</p>;
  }

  return null;
}

function humanize(value: string): string {
  return value
    .replaceAll(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ");
}

function labelFor(type: CollaborationArtifactType): string {
  switch (type) {
    case "organizational_brief":
      return "Organizational brief";
    case "event_plan":
      return "Event plan";
    case "responsibility_proposals":
      return "Responsibility proposals";
    case "communications_draft":
      return "Communications draft";
    case "consolidated_plan":
      return "Consolidated plan";
  }
}
