import { useId } from "react";

export function SpatialFallback() {
  const gradientId = useId();
  return (
    <div aria-hidden="true" className="spatial-fallback">
      <svg
        className="spatial-fallback-svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <radialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="32" fill={`url(#${gradientId})`} />
        <circle cx="50" cy="50" r="18" fill="var(--color-accent)" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="var(--color-border)" strokeWidth="0.8" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="var(--color-border)" strokeWidth="0.8" />
      </svg>
    </div>
  );
}
