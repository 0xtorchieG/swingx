import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { membershipLabel } from "@/lib/format";
import type {
  GroupExpertise,
  GroupSummary,
  MemberPage,
} from "@/types/organizational-context";

export function GroupDetailView({
  group,
  members,
  expertise,
}: {
  group: GroupSummary;
  members: MemberPage;
  expertise: GroupExpertise;
}) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Group"
        title={group.name}
        description={group.description ?? "A cluster of people inside the club."}
      />
      <p className="text-sm text-muted-foreground">{group.memberCount} members</p>

      <section className="panel rounded-[28px] p-6">
        <h2 className="text-lg font-semibold tracking-tight">Members</h2>
        {members.items.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No members"
              body="This group has no people assigned in the organizational record."
            />
          </div>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {members.items.map((member) => (
              <li key={member.personId}>
                <Link
                  href={`/people/${member.personId}`}
                  className="block rounded-2xl border border-line px-4 py-3 hover:border-teal/40"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-foam">{member.displayName}</p>
                    <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      {membershipLabel(member.membershipStatus)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {member.organizationalRoles.map((role) => role.name).join(" · ") ||
                      "Member"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <CapabilityList title="Group expertise" items={expertise.expertise} />
        <CapabilityList title="Shared interests" items={expertise.interests} />
      </div>
    </div>
  );
}

function CapabilityList({
  title,
  items,
}: {
  title: string;
  items: GroupExpertise["expertise"];
}) {
  return (
    <section className="panel rounded-[28px] p-6">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing recorded for this group.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {items.map((skill) => (
            <li key={skill.skillId} className="flex items-center justify-between text-sm">
              <span className="text-foam">{skill.name}</span>
              <span className="text-muted-foreground">{skill.memberCount}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
