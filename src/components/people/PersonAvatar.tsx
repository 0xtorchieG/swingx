import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function PersonAvatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Avatar>
      <AvatarFallback>{initials || "?"}</AvatarFallback>
    </Avatar>
  );
}
