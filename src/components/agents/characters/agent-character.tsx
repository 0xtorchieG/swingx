"use client";

import { type AgentCharacterId } from "@/components/agents/characters/character-meta";

export type { AgentCharacterId } from "@/components/agents/characters/character-meta";
export { resolveAgentCharacter } from "@/components/agents/characters/character-meta";

export type AgentPresence = "idle" | "thinking" | "working" | "completed" | "error";

export type AgentCharacterSize = "sm" | "md" | "lg" | "hero";

interface Palette {
  body: string;
  belly: string;
  shade: string;
  ink: string;
  accent: string;
}

const PALETTES: Record<AgentCharacterId, Palette> = {
  coordinator: {
    body: "#1c6672",
    belly: "#4d9aa3",
    shade: "#124852",
    ink: "#10262b",
    accent: "#c7efe6",
  },
  planner: {
    body: "#d4784e",
    belly: "#f0b089",
    shade: "#a35332",
    ink: "#3a1c10",
    accent: "#ffe1c2",
  },
  communications: {
    body: "#8b74b8",
    belly: "#c2b0de",
    shade: "#64528c",
    ink: "#241833",
    accent: "#f3e9ff",
  },
  generic: {
    body: "#8a7968",
    belly: "#c4b5a4",
    shade: "#5e5146",
    ink: "#2a241e",
    accent: "#f4eadc",
  },
};

const SIZE: Record<AgentCharacterSize, number> = {
  sm: 32,
  md: 52,
  lg: 88,
  hero: 168,
};

export function AgentCharacter({
  character,
  presence = "idle",
  size = "md",
  className = "",
  title,
}: {
  character: AgentCharacterId;
  presence?: AgentPresence;
  size?: AgentCharacterSize;
  className?: string;
  title?: string;
}) {
  const pixels = SIZE[size];

  return (
    <svg
      viewBox="0 0 120 120"
      width={pixels}
      height={pixels}
      role="img"
      aria-label={title ?? characterLabel(character, presence)}
      className={`shrink-0 ${className}`}
    >
      <AgentMark character={character} presence={presence} />
    </svg>
  );
}

export function AgentMark({
  character,
  presence = "idle",
}: {
  character: AgentCharacterId;
  presence?: AgentPresence;
}) {
  const palette = PALETTES[character];

  return (
    <g>
      <ellipse cx="60" cy="110" rx="28" ry="4" fill="#02060a" opacity="0.35" />
      {character === "coordinator" ? <Coordinator palette={palette} presence={presence} /> : null}
      {character === "planner" ? <Planner palette={palette} presence={presence} /> : null}
      {character === "communications" ? (
        <Communications palette={palette} presence={presence} />
      ) : null}
      {character === "generic" ? <Generic palette={palette} presence={presence} /> : null}
      <PresenceMark presence={presence} accent={palette.accent} />
    </g>
  );
}

function Coordinator({ palette, presence }: { palette: Palette; presence: AgentPresence }) {
  const gaze = gazeFor(presence);

  return (
    <g>
      <rect x="24" y="66" width="72" height="40" rx="18" fill={palette.body} />
      <path d="M72 66h24v28c0 8-8 12-16 12V78c0-6-4-10-8-12z" fill={palette.shade} />
      <rect x="40" y="78" width="30" height="20" rx="10" fill={palette.belly} />
      <circle cx="60" cy="52" r="23" fill={palette.body} />
      <path d="M36 28c8-8 28-12 40-4 8 5 16 4 20-2-6 10-16 14-28 12-10-1-22 0-32-6z" fill={palette.shade} />
      <path d="M38 34h26" stroke={palette.accent} strokeWidth="3.5" strokeLinecap="round" />
      <Eyes
        left={49}
        right={73}
        y={56}
        gaze={gaze}
        ink={palette.ink}
        lid={palette.body}
        mood={presence === "error" ? "concern" : "steady"}
      />
    </g>
  );
}

function Planner({ palette, presence }: { palette: Palette; presence: AgentPresence }) {
  const gaze = gazeFor(presence);

  return (
    <g>
      <g transform="rotate(-8 56 78)">
        <rect x="36" y="60" width="40" height="46" rx="18" fill={palette.body} />
        <path d="M60 60h16v34c0 8-6 12-14 12V72c0-6-1-10-2-12z" fill={palette.shade} />
        <rect x="44" y="74" width="16" height="22" rx="8" fill={palette.belly} />
        <circle cx="52" cy="44" r="20" fill={palette.body} />
        <Eyes
          left={43}
          right={62}
          y={46}
          gaze={gaze}
          ink={palette.ink}
          lid={palette.body}
          mood={presence === "error" ? "concern" : "bright"}
        />
      </g>
      <path d="M86 18h4v30h-4z" fill={palette.shade} />
      <path d="M90 18l24 9-24 9z" fill={palette.accent} />
    </g>
  );
}

function Communications({ palette, presence }: { palette: Palette; presence: AgentPresence }) {
  const gaze = gazeFor(presence);
  const smiling = presence === "idle" || presence === "completed";

  return (
    <g>
      <rect x="34" y="74" width="52" height="32" rx="16" fill={palette.body} />
      <path d="M68 74h18v22c0 6-6 10-12 10V82c0-4-3-7-6-8z" fill={palette.shade} />
      <rect x="46" y="84" width="22" height="14" rx="7" fill={palette.belly} />
      <ellipse cx="60" cy="52" rx="24" ry="26" fill={palette.body} />
      <path d="M36 40 L16 54 L38 66 Z" fill={palette.body} />
      <path d="M84 40 L104 54 L82 66 Z" fill={palette.body} />
      <path d="M34 46 L24 54 L36 60 Z" fill={palette.belly} />
      <path d="M86 46 L96 54 L84 60 Z" fill={palette.belly} />
      <Eyes
        left={50}
        right={72}
        y={52}
        gaze={gaze}
        ink={palette.ink}
        lid={palette.body}
        mood={presence === "error" ? "concern" : "warm"}
      />
      {smiling ? (
        <path
          d="M50 66c4 6 16 6 20 0"
          fill="none"
          stroke={palette.ink}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.75"
        />
      ) : null}
    </g>
  );
}

function Generic({ palette, presence }: { palette: Palette; presence: AgentPresence }) {
  return (
    <g>
      <ellipse cx="60" cy="78" rx="26" ry="28" fill={palette.body} />
      <ellipse cx="60" cy="86" rx="14" ry="12" fill={palette.belly} />
      <Eyes
        left={50}
        right={70}
        y={72}
        gaze={gazeFor(presence)}
        ink={palette.ink}
        lid={palette.body}
        mood="steady"
      />
    </g>
  );
}

function Eyes({
  left,
  right,
  y,
  gaze,
  ink,
  lid,
  mood,
}: {
  left: number;
  right: number;
  y: number;
  gaze: number;
  ink: string;
  lid: string;
  mood: "steady" | "bright" | "warm" | "concern";
}) {
  const tall = mood === "warm" || mood === "bright";
  const rx = mood === "steady" ? 7 : 8;
  const ry = tall ? 9 : 5.5;

  return (
    <g>
      <Eye cx={left} cy={y} rx={rx} ry={ry} gaze={gaze} ink={ink} lid={lid} concerned={mood === "concern"} />
      <Eye cx={right} cy={y} rx={rx} ry={ry} gaze={gaze} ink={ink} lid={lid} concerned={mood === "concern"} />
      {mood === "concern" ? (
        <g stroke={ink} strokeWidth="1.8" strokeLinecap="round" opacity="0.7" fill="none">
          <path d={`M${left - 6} ${y - 8}l8 3`} />
          <path d={`M${right + 6} ${y - 8}l-8 3`} />
        </g>
      ) : null}
    </g>
  );
}

function Eye({
  cx,
  cy,
  rx,
  ry,
  gaze,
  ink,
  lid,
  concerned,
}: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  gaze: number;
  ink: string;
  lid: string;
  concerned: boolean;
}) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={concerned ? ry * 0.7 : ry} fill="#f7fbff" />
      <circle cx={cx + gaze} cy={cy + 0.6} r={Math.max(2.4, rx * 0.42)} fill={ink} />
      <circle cx={cx + gaze - 1.2} cy={cy - 1.2} r="1.1" fill="#fff" opacity="0.9" />
      <ellipse cx={cx} cy={cy - ry * 0.95} rx={rx + 0.8} ry={ry * 0.32} fill={lid} />
    </g>
  );
}

function PresenceMark({ presence, accent }: { presence: AgentPresence; accent: string }) {
  if (presence === "thinking") {
    return (
      <g fill={accent}>
        <circle cx="46" cy="14" r="2.4" />
        <circle cx="56" cy="10" r="2.4" opacity="0.75" />
        <circle cx="66" cy="14" r="2.4" opacity="0.5" />
      </g>
    );
  }

  if (presence === "working") {
    return (
      <path
        d="M86 18a16 16 0 0 1 12 22"
        fill="none"
        stroke={accent}
        strokeWidth="3"
        strokeLinecap="round"
      />
    );
  }

  if (presence === "completed") {
    return (
      <g>
        <circle cx="96" cy="24" r="9" fill="#1f6b4a" />
        <path d="M91 24l3.5 3.5 7-7" fill="none" stroke="#e9fff4" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  }

  if (presence === "error") {
    return (
      <g>
        <circle cx="96" cy="24" r="9" fill="#8d3d32" />
        <path d="M92 20l8 8M100 20l-8 8" stroke="#ffe8e2" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  }

  return null;
}

function gazeFor(presence: AgentPresence): number {
  if (presence === "thinking") {
    return -1.6;
  }

  if (presence === "working") {
    return 1.8;
  }

  if (presence === "error") {
    return 0;
  }

  return 0.4;
}

function characterLabel(character: AgentCharacterId, presence: AgentPresence): string {
  const name =
    character === "coordinator"
      ? "Organization Coordinator"
      : character === "planner"
        ? "Event Planner"
        : character === "communications"
          ? "Communications Agent"
          : "Agent";

  return `${name}, ${presence}`;
}

export function agentAccent(character: AgentCharacterId): string {
  return PALETTES[character].body;
}
