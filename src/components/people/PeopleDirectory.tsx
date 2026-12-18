"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { membershipLabel } from "@/lib/format";
import type {
  GroupSummary,
  MemberProfile,
  OrganizationalRoleSummary,
  SkillDistribution,
} from "@/types/organizational-context";
import { PersonDetail } from "./PersonDetail";

export function PeopleDirectory({
  profiles,
  groups,
  roles,
  skills,
  initialPersonId = null,
}: {
  profiles: MemberProfile[];
  groups: GroupSummary[];
  roles: OrganizationalRoleSummary[];
  skills: SkillDistribution[];
  initialPersonId?: string | null;
}) {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [skillId, setSkillId] = useState("");
  const [status, setStatus] = useState("");
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(
    initialPersonId,
  );

  const expertiseSkills = skills.filter((skill) => skill.kind === "expertise");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return profiles.filter((profile) => {
      const { member } = profile;
      const nameMatch =
        needle.length === 0 ||
        member.displayName.toLowerCase().includes(needle) ||
        member.firstName.toLowerCase().includes(needle) ||
        member.lastName.toLowerCase().includes(needle);

      if (!nameMatch) {
        return false;
      }

      if (groupId && !member.groups.some((group) => group.id === groupId)) {
        return false;
      }

      if (roleId && !member.organizationalRoles.some((role) => role.id === roleId)) {
        return false;
      }

      if (skillId && !profile.expertise.some((skill) => skill.skillId === skillId)) {
        return false;
      }

      if (status && member.membershipStatus !== status) {
        return false;
      }

      return true;
    });
  }, [profiles, query, groupId, roleId, skillId, status]);

  const selected = selectedPersonId
    ? profiles.find((profile) => profile.member.personId === selectedPersonId) ?? null
    : null;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-4">
        <form
          className="panel grid gap-3 rounded-[24px] p-4 md:grid-cols-2 xl:grid-cols-5"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="flex flex-col gap-1 text-xs text-muted">
            Search
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name"
              className="rounded-xl border border-line bg-ocean-950/60 px-3 py-2 text-sm text-foam outline-none placeholder:text-muted focus:border-teal"
            />
          </label>
          <FilterSelect
            label="Group"
            value={groupId}
            onChange={setGroupId}
            options={groups.map((group) => ({ value: group.id, label: group.name }))}
          />
          <FilterSelect
            label="Role"
            value={roleId}
            onChange={setRoleId}
            options={roles.map((role) => ({ value: role.id, label: role.name }))}
          />
          <FilterSelect
            label="Expertise"
            value={skillId}
            onChange={setSkillId}
            options={expertiseSkills.map((skill) => ({
              value: skill.skillId,
              label: skill.name,
            }))}
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
              { value: "invited", label: "Invited" },
            ]}
          />
        </form>
        <p className="text-xs text-muted">
          {filtered.length} of {profiles.length} people
        </p>
        {filtered.length === 0 ? (
          <p className="panel rounded-[24px] p-6 text-sm text-mist">
            No people match those filters.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {filtered.map((profile) => {
              const { member } = profile;
              const selectedCard = member.personId === selectedPersonId;

              return (
                <li key={member.personId}>
                  <button
                    type="button"
                    onClick={() => setSelectedPersonId(member.personId)}
                    className={`panel w-full rounded-2xl p-4 text-left transition hover:border-teal/40 ${
                      selectedCard ? "border-teal/50" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-foam">{member.displayName}</p>
                        <p className="mt-1 text-xs text-muted">
                          {member.organizationalRoles.map((role) => role.name).join(" · ") ||
                            "Member"}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${
                          member.membershipStatus === "active"
                            ? "bg-teal/15 text-teal"
                            : "bg-coral/15 text-coral"
                        }`}
                      >
                        {membershipLabel(member.membershipStatus)}
                      </span>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-mist">
                      {member.groups.map((group) => group.name).join(" · ") || "No group"}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      {profile.expertise
                        .slice(0, 3)
                        .map((skill) => skill.name)
                        .join(" · ") || "No expertise listed"}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {selected ? (
        <PersonDetail
          profile={selected}
          onClose={() => setSelectedPersonId(null)}
          graphHref={`/network?person=${selected.member.personId}`}
        />
      ) : (
        <aside className="panel hidden h-fit rounded-[28px] p-6 xl:block">
          <p className="text-[11px] uppercase tracking-[0.2em] text-teal">Directory</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight">Find a person</h2>
          <p className="mt-3 text-sm leading-6 text-mist">
            Filter the club, then open anyone to see how they sit in the network.
          </p>
          <Link
            href="/network"
            className="mt-5 inline-flex text-sm text-teal hover:text-turquoise"
          >
            Open the social graph
          </Link>
        </aside>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-xl border border-line bg-ocean-950/60 px-3 py-2 text-sm text-foam outline-none focus:border-teal"
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
