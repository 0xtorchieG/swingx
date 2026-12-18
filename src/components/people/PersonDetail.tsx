import Link from "next/link";
import { formatAvailabilitySummary, formatRelationshipType, membershipLabel } from "@/lib/format";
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
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-teal">Person</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{member.displayName}</h2>
          <p className="mt-1 text-sm text-mist">
            <span
              className={`mr-2 inline-block size-1.5 rounded-full ${
                member.membershipStatus === "active" ? "bg-teal" : "bg-coral"
              }`}
              aria-hidden="true"
            />
            {membershipLabel(member.membershipStatus)}
            {member.organizationalRoles[0]
              ? ` · ${member.organizationalRoles[0].name}`
              : null}
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-line px-3 py-1 text-xs text-mist hover:text-foam"
          >
            Clear
          </button>
        ) : null}
      </div>

      {profile.bio ? (
        <p className="text-sm leading-6 text-mist">{profile.bio}</p>
      ) : null}

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Roles</h3>
        <p className="mt-2 text-sm text-foam">
          {member.organizationalRoles.length > 0
            ? member.organizationalRoles.map((role) => role.name).join(" · ")
            : "No organizational role assigned"}
        </p>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Groups</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {member.groups.length > 0 ? (
            member.groups.map((group) => (
              <Link
                key={group.id}
                href={`/groups/${group.slug}`}
                className="rounded-full border border-line px-2.5 py-1 text-xs text-mist hover:text-foam"
              >
                {group.name}
              </Link>
            ))
          ) : (
            <p className="text-sm text-muted">Not in a group yet.</p>
          )}
        </div>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Expertise</h3>
        <TagList
          items={profile.expertise.map((skill) => skill.name)}
          empty="No expertise recorded"
        />
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Interests</h3>
        <TagList
          items={profile.interests.map((skill) => skill.name)}
          empty="No interests recorded"
        />
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Availability</h3>
        <p className="mt-2 text-sm leading-6 text-mist">
          {formatAvailabilitySummary(profile.availability)}
        </p>
      </section>

      <section>
        <h3 className="text-xs uppercase tracking-[0.18em] text-muted">Connections</h3>
        <p className="mt-2 text-sm text-foam">
          {connections === 1 ? "1 relationship" : `${connections} relationships`}
        </p>
        {relationships.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2">
            {relationships.map((relationship) => (
              <li key={relationship.id} className="text-sm text-mist">
                <span className="text-foam">{relationship.other.label}</span>
                <span className="text-muted">
                  {" "}
                  · {formatRelationshipType(relationship.relationshipType)}
                  {relationship.direction === "outgoing" ? " →" : null}
                  {relationship.direction === "incoming" ? " ←" : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">No recorded relationships.</p>
        )}
      </section>

      {graphHref ? (
        <Link
          href={graphHref}
          className="mt-auto inline-flex items-center justify-center rounded-full bg-teal/15 px-4 py-2 text-sm text-teal hover:bg-teal/20"
        >
          View in the social graph
        </Link>
      ) : null}
    </aside>
  );
}

function TagList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) {
    return <p className="mt-2 text-sm text-muted">{empty}</p>;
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
