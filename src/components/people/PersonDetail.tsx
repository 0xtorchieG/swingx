import Link from "next/link";
import { PersonAvatar } from "@/components/people/PersonAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatAvailabilitySummary, formatRelationshipType } from "@/lib/format";
import type { MemberProfile } from "@/types/organizational-context";

export function PersonDetail({
  profile,
  onClose,
  graphHref,
}: {
  profile: MemberProfile;
  onClose?: () => void;
  graphHref?: string;
}) {
  const { member } = profile;
  const connections = profile.social.relationships.length;
  const relationships = profile.social.relationships.slice(0, 8);

  return (
    <aside
      className="panel flex h-full flex-col gap-5 overflow-y-auto rounded-[28px] p-6"
      aria-label={`${member.displayName} details`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <PersonAvatar name={member.displayName} />
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-teal">Person</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{member.displayName}</h2>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-mist">
              <StatusBadge status={member.membershipStatus} />
              {member.organizationalRoles[0] ? (
                <span>· {member.organizationalRoles[0].name}</span>
              ) : null}
            </p>
          </div>
        </div>
        {onClose ? (
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Clear
          </Button>
        ) : null}
      </div>

      {profile.bio ? (
        <p className="text-sm leading-6 text-mist">{profile.bio}</p>
      ) : null}

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Roles</h3>
        <p className="mt-2 text-sm text-foam">
          {member.organizationalRoles.length > 0
            ? member.organizationalRoles.map((role) => role.name).join(" · ")
            : "No organizational role assigned"}
        </p>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Groups</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {member.groups.length > 0 ? (
            member.groups.map((group) => (
              <Badge key={group.id} variant="outline" asChild>
                <Link href={`/groups/${group.slug}`}>{group.name}</Link>
              </Badge>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">Not in a group yet.</p>
          )}
        </div>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Expertise</h3>
        <TagList
          items={profile.expertise.map((skill) => skill.name)}
          empty="No expertise recorded"
        />
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Interests</h3>
        <TagList
          items={profile.interests.map((skill) => skill.name)}
          empty="No interests recorded"
        />
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Availability</h3>
        <p className="mt-2 text-sm leading-6 text-mist">
          {formatAvailabilitySummary(profile.availability)}
        </p>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Connections</h3>
        <p className="mt-2 text-sm text-foam">
          {connections === 1 ? "1 relationship" : `${connections} relationships`}
        </p>
        {relationships.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2">
            {relationships.map((relationship) => (
              <li key={relationship.id} className="text-sm text-mist">
                <span className="text-foam">{relationship.other.label}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {formatRelationshipType(relationship.relationshipType)}
                  {relationship.direction === "outgoing" ? " →" : null}
                  {relationship.direction === "incoming" ? " ←" : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No recorded relationships.</p>
        )}
      </section>

      {graphHref ? (
        <Button asChild variant="secondary" className="mt-auto w-fit">
          <Link href={graphHref}>View in the social graph</Link>
        </Button>
      ) : null}
    </aside>
  );
}

function TagList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) {
    return <p className="mt-2 text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item}
          className="rounded-full border border-line px-2.5 py-1 text-xs text-mist"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
