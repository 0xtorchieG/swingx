import { generateCoralReef } from "./generate-reef";

const REEF = generateCoralReef();

export function CoralReef() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      <div className="reef-wash absolute inset-0" />
      <pre className="reef-layer reef-layer-teal absolute -left-[8%] top-[-6%] min-h-[120%] min-w-[120%] select-none font-mono text-[10px] leading-[1.15] tracking-[0.08em] sm:text-[11px]">
        {REEF}
      </pre>
      <pre className="reef-layer reef-layer-coral absolute -left-[4%] top-[-2%] min-h-[120%] min-w-[120%] select-none font-mono text-[10px] leading-[1.15] tracking-[0.08em] sm:text-[11px]">
        {REEF}
      </pre>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(6,20,28,0.15),rgba(4,12,18,0.78)_62%,rgba(3,10,14,0.92))]" />
    </div>
  );
}
