import { cn } from "@/lib/utils";

export type AgentCharacterId = "coordinator" | "planner" | "communications";

export type AgentPresence = "idle" | "thinking" | "working" | "completed" | "error";

export type AgentCharacterSize = "sm" | "md" | "lg" | "hero";

const SIZE_PX: Record<AgentCharacterSize, number> = {
  sm: 28,
  md: 48,
  lg: 84,
  hero: 168,
};

interface Palette {
  body: string;
  belly: string;
  ink: string;
  accent: string;
}

const PALETTE: Record<AgentCharacterId | "generic", Palette> = {
  coordinator: {
    body: "#1f6670",
    belly: "#3c9098",
    ink: "#10262b",
    accent: "#9fd4cc",
  },
  planner: {
    body: "#c56d56",
    belly: "#e09a82",
    ink: "#3a221c",
    accent: "#f0c7a4",
  },
  communications: {
    body: "#8d7eb4",
    belly: "#c3b6db",
    ink: "#2a2438",
    accent: "#e4dcf2",
  },
  generic: {
    body: "#8a7860",
    belly: "#d4c09a",
    ink: "#2c2418",
    accent: "#efe4cc",
  },
};

const LABEL: Record<AgentCharacterId | "generic", string> = {
  coordinator: "Organization Coordinator",
  planner: "Event Planner",
  communications: "Communications Agent",
  generic: "Agent",
};

export function resolveAgentCharacter(input: {
  definitionId?: string | null;
  name?: string | null;
}): AgentCharacterId | null {
  const id = (input.definitionId ?? "").toLowerCase();
  const name = (input.name ?? "").toLowerCase();
  const haystack = `${id} ${name}`;

  if (haystack.includes("event") || haystack.includes("planner")) {
    return "planner";
  }

  if (haystack.includes("communicat")) {
    return "communications";
  }

  if (haystack.includes("coordinator") || haystack.includes("organization")) {
    return "coordinator";
  }

  return null;
}

function pupilShift(presence: AgentPresence): { x: number; y: number; scale: number } {
  switch (presence) {
    case "thinking":
      return { x: 0, y: -2.4, scale: 0.92 };
    case "working":
      return { x: 2.6, y: 0.4, scale: 1 };
    case "completed":
      return { x: 0, y: 1.4, scale: 0.82 };
    case "error":
      return { x: 0, y: -0.4, scale: 1.2 };
    default:
      return { x: 0, y: 0, scale: 1 };
  }
}

function Eyes({
  left,
  right,
  y,
  rx,
  ry,
  presence,
  ink,
}: {
  left: number;
  right: number;
  y: number;
  rx: number;
  ry: number;
  presence: AgentPresence;
  ink: string;
}) {
  const shift = pupilShift(presence);

  return (
    <g>
      <ellipse cx={left} cy={y} rx={rx} ry={ry} fill="#f7fbfb" />
      <ellipse cx={right} cy={y} rx={rx} ry={ry} fill="#f7fbfb" />
      <g transform={`translate(${shift.x} ${shift.y})`}>
        <circle cx={left + 0.6} cy={y + 0.4} r={3.1 * shift.scale} fill={ink} />
        <circle cx={right + 0.6} cy={y + 0.4} r={3.1 * shift.scale} fill={ink} />
      </g>
      <circle cx={left - 1.8} cy={y - 1.6} r={1.15} fill="#ffffff" opacity={0.9} />
      <circle cx={right - 1.8} cy={y - 1.6} r={1.15} fill="#ffffff" opacity={0.9} />
    </g>
  );
}

function PresenceMark({
  presence,
  accent,
}: {
  presence: AgentPresence;
  accent: string;
}) {
  if (presence === "thinking") {
    return (
      <g fill={accent}>
        <circle cx="48" cy="20" r="2.2" />
        <circle cx="60" cy="16" r="2.6" />
        <circle cx="72" cy="20" r="2.2" />
      </g>
    );
  }

  if (presence === "working") {
    return (
      <path
        d="M86 34c6 6 8 14 4 22"
        fill="none"
        stroke={accent}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    );
  }

  if (presence === "completed") {
    return (
      <path
        d="M84 30l6 6 12-14"
        fill="none"
        stroke={accent}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }

  if (presence === "error") {
    return (
      <g stroke="#c46b5a" strokeWidth="2.4" strokeLinecap="round">
        <path d="M86 28l10 10" />
        <path d="M96 28l-10 10" />
      </g>
    );
  }

  return null;
}

export function AgentMark({
  character,
  presence = "idle",
}: {
  character: AgentCharacterId | null;
  presence?: AgentPresence;
}) {
  const id = character ?? "generic";
  const palette = PALETTE[id];

  return (
    <g>
      <ellipse cx="60" cy="108" rx="28" ry="5" fill="#000000" opacity="0.28" />
      {id === "coordinator" ? <CoordinatorBody palette={palette} /> : null}
      {id === "planner" ? <PlannerBody palette={palette} /> : null}
      {id === "communications" ? <CommunicationsBody palette={palette} /> : null}
      {id === "generic" ? <GenericBody palette={palette} /> : null}
      <Eyes
        left={id === "communications" ? 46 : 48}
        right={id === "communications" ? 76 : 74}
        y={id === "planner" ? 64 : id === "communications" ? 68 : 60}
        rx={id === "communications" ? 8.2 : 7.4}
        ry={id === "coordinator" ? 5.6 : id === "communications" ? 8.2 : 6.4}
        presence={presence}
        ink={palette.ink}
      />
      <PresenceMark presence={presence} accent={palette.accent} />
      {presence === "error" ? (
        <ellipse
          cx="60"
          cy="70"
          rx="40"
          ry="42"
          fill="none"
          stroke="#c46b5a"
          strokeWidth="2"
          opacity="0.8"
        />
      ) : null}
    </g>
  );
}

function CoordinatorBody({ palette }: { palette: Palette }) {
  return (
    <g>
      <ellipse cx="60" cy="66" rx="30" ry="36" fill={palette.body} />
      <ellipse cx="60" cy="78" rx="16" ry="16" fill={palette.belly} />
      <path d="M46 36h28" stroke={palette.accent} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function PlannerBody({ palette }: { palette: Palette }) {
  return (
    <g>
      <g transform="rotate(-10 62 70)">
        <path
          d="M62 30c16 8 28 24 24 44-4 20-16 32-24 32s-20-12-24-32c-4-20 8-36 24-44z"
          fill={palette.body}
        />
        <ellipse cx="62" cy="78" rx="14" ry="16" fill={palette.belly} />
      </g>
      <path d="M90 66l16-8-4 24z" fill={palette.accent} />
    </g>
  );
}

function CommunicationsBody({ palette }: { palette: Palette }) {
  return (
    <g>
      <circle cx="28" cy="64" r="11" fill={palette.body} />
      <circle cx="92" cy="64" r="11" fill={palette.body} />
      <ellipse cx="60" cy="72" rx="36" ry="30" fill={palette.body} />
      <ellipse cx="60" cy="80" rx="20" ry="16" fill={palette.belly} />
    </g>
  );
}

function GenericBody({ palette }: { palette: Palette }) {
  return (
    <g>
      <ellipse cx="60" cy="70" rx="26" ry="32" fill={palette.body} />
      <ellipse cx="60" cy="80" rx="14" ry="16" fill={palette.belly} />
    </g>
  );
}

const PRESENCE_LABEL: Record<AgentPresence, string> = {
  idle: "idle",
  thinking: "thinking",
  working: "working",
  completed: "completed",
  error: "needs attention",
};

export function AgentCharacter({
  character,
  presence = "idle",
  size = "md",
  className,
  title,
}: {
  character: AgentCharacterId | null;
  presence?: AgentPresence;
  size?: AgentCharacterSize;
  className?: string;
  title?: string;
}) {
  const px = SIZE_PX[size];
  const label = title ?? `${LABEL[character ?? "generic"]}, ${PRESENCE_LABEL[presence]}`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
      className={cn("shrink-0", className)}
    >
      <AgentMark character={character} presence={presence} />
    </svg>
  );
}

export function agentAccent(character: AgentCharacterId | null): string {
  return PALETTE[character ?? "generic"].body;
}
