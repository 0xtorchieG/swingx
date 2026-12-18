import { Bot, Network, ScrollText } from "lucide-react";

const foundations = [
  {
    title: "Shared context",
    description:
      "Purpose, goals, initiatives, and decisions will live here as the organization record.",
    icon: Network,
  },
  {
    title: "Participants",
    description:
      "Humans and agents will appear here as members of the same organization.",
    icon: Bot,
  },
  {
    title: "Activity",
    description:
      "Meaningful actions will be recorded here so the organization can see what happened.",
    icon: ScrollText,
  },
] as const;

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <header className="border-b border-foreground/10">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <p className="text-sm font-semibold tracking-tight">SwingX</p>
          <p className="text-xs text-foreground/60">Foundation</p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-12">
        <section className="flex max-w-2xl flex-col gap-4">
          <p className="text-sm font-medium text-foreground/60">Milestone 0</p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            An operating system for purpose-driven organizations.
          </h1>
          <p className="text-lg leading-8 text-foreground/70">
            Humans and agents will share organizational context, goals, and
            work. This screen is a placeholder while the foundation is in
            place.
          </p>
        </section>

        <section aria-labelledby="foundations-heading">
          <h2 id="foundations-heading" className="sr-only">
            Foundation areas
          </h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {foundations.map((item) => {
              const Icon = item.icon;

              return (
                <li
                  key={item.title}
                  className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-5"
                >
                  <Icon aria-hidden="true" className="size-5" />
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="text-sm leading-6 text-foreground/70">
                    {item.description}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </div>
  );
}
