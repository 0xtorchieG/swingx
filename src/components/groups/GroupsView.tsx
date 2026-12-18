"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Progress } from "@/components/ui/progress";
import type {
  GroupSummary,
  MemberDirectoryEntry,
  SkillDistribution,
} from "@/types/organizational-context";

export function GroupsView({
  groups,
  skills,
  members: allMembers,
}: {
  groups: GroupSummary[];
  skills: SkillDistribution[];
  members: MemberDirectoryEntry[];
}) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    groups[0]?.slug ?? null,
  );
  const selected = groups.find((group) => group.slug === selectedSlug) ?? null;
  const members = useMemo(() => {
    if (!selected) {
      return [];
    }

    return allMembers.filter((member) =>
      member.groups.some((group) => group.id === selected.id),
    );
  }, [allMembers, selected]);
  const expertise = skills
    .filter((skill) => skill.kind === "expertise" && skill.memberCount > 0)
    .sort((left, right) => right.memberCount - left.memberCount);
  const interests = skills
    .filter((skill) => skill.kind === "interest" && skill.memberCount > 0)
    .sort((left, right) => right.memberCount - left.memberCount);

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="panel rounded-[28px] p-4">
        <h2 className="px-2 text-sm font-medium text-foam">Groups</h2>
        <ul className="mt-3 flex flex-col gap-1">
          {groups.map((group) => {
            const active = group.slug === selectedSlug;

            return (
              <li key={group.id}>
                <button
                  type="button"
                  onClick={() => setSelectedSlug(group.slug)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-sm ${
                    active ? "bg-foam/10 text-foam" : "text-mist hover:bg-foam/5"
                  }`}
                >
                  <span>{group.name}</span>
                  <span className="text-xs text-muted-foreground">{group.memberCount}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="flex flex-col gap-6">
        {selected ? (
          <section className="panel rounded-[28px] p-6">
            <p className="text-[11px] uppercase tracking-[0.2em] text-teal">Group</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">{selected.name}</h2>
            {selected.description ? (
              <p className="mt-3 max-w-2xl text-sm leading-6 text-mist">
                {selected.description}
              </p>
            ) : null}
            <p className="mt-3 text-sm text-muted-foreground">{selected.memberCount} members</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {members.map((member) => (
                <li key={member.personId}>
                  <Link
                    href={`/people/${member.personId}`}
                    className="block rounded-2xl border border-line px-4 py-3 hover:border-teal/40"
                  >
                    <p className="text-sm font-medium text-foam">
                      {member.displayName}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {member.organizationalRoles
                        .map((role) => role.name)
                        .join(" · ") || "Member"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            {members.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No members in this group.</p>
            ) : null}
            <Link
              href={`/groups/${selected.slug}`}
              className="mt-6 inline-flex text-sm text-teal hover:text-turquoise"
            >
              Open group capabilities
            </Link>
          </section>
        ) : null}

        <section className="panel rounded-[28px] p-6">
          <h2 className="text-lg font-semibold tracking-tight">Collective expertise</h2>
          <p className="mt-2 text-sm text-mist">
            Skills held across the club, ranked by how many people share them.
          </p>
          <DistributionList items={expertise} />
        </section>

        <section className="panel rounded-[28px] p-6">
          <h2 className="text-lg font-semibold tracking-tight">Shared interests</h2>
          {interests.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No interests recorded.</p>
          ) : (
            <DistributionList items={interests} />
          )}
        </section>
      </div>
    </div>
  );
}

function DistributionList({ items }: { items: SkillDistribution[] }) {
  const max = items[0]?.memberCount ?? 1;

  return (
    <ul className="mt-5 flex flex-col gap-3">
      {items.map((skill) => (
        <li key={skill.skillId}>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-foam">{skill.name}</span>
            <span className="text-muted-foreground">{skill.memberCount}</span>
          </div>
          <Progress
            value={Math.max(8, (skill.memberCount / max) * 100)}
            className="mt-1"
            aria-label={`${skill.name}: ${skill.memberCount} people`}
          />
        </li>
      ))}
    </ul>
  );
}
