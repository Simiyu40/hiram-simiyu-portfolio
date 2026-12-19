/**
 * Server-rendered zero-GPU / no-JS poster for the experience band. This
 * component has no client boundary and imports no rendering library; the GPU
 * canvas overlays it only after successful initialization.
 */
export function ExperiencePoster() {
  return (
    <div
      aria-hidden="true"
      className="experience-poster"
      data-experience-poster=""
    >
      <svg
        className="experience-poster-svg"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1200 800"
      >
        <defs>
          <radialGradient id="experience-poster-glow" cx="50%" cy="46%" r="48%">
            <stop
              offset="0%"
              stopColor="var(--color-accent)"
              stopOpacity="0.32"
            />
            <stop
              offset="55%"
              stopColor="var(--color-accent)"
              stopOpacity="0.08"
            />
            <stop offset="100%" stopColor="var(--color-bg)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="experience-poster-line" x1="0" x2="1" y1="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--color-border)"
              stopOpacity="0.1"
            />
            <stop
              offset="50%"
              stopColor="var(--color-border)"
              stopOpacity="0.55"
            />
            <stop
              offset="100%"
              stopColor="var(--color-border)"
              stopOpacity="0.1"
            />
          </linearGradient>
        </defs>
        <circle cx="600" cy="370" fill="url(#experience-poster-glow)" r="360" />
        <g fill="none" stroke="url(#experience-poster-line)" strokeWidth="1">
          <ellipse cx="600" cy="370" rx="300" ry="186" />
          <ellipse
            cx="600"
            cy="370"
            rx="224"
            ry="132"
            transform="rotate(-18 600 370)"
          />
          <ellipse
            cx="600"
            cy="370"
            rx="384"
            ry="236"
            transform="rotate(14 600 370)"
          />
          <line x1="120" x2="1080" y1="370" y2="370" />
          <line x1="600" x2="600" y1="70" y2="720" />
        </g>
        <g fill="var(--color-accent)">
          <circle cx="386" cy="330" r="4.5" />
          <circle cx="416" cy="360" r="3" />
          <circle cx="812" cy="286" r="4" />
          <circle cx="842" cy="318" r="2.6" />
          <circle cx="594" cy="504" r="4.2" />
          <circle cx="622" cy="514" r="2.8" />
        </g>
        <g fill="var(--color-border)" opacity="0.8">
          <circle cx="340" cy="326" r="2.2" />
          <circle cx="352" cy="382" r="2.2" />
          <circle cx="470" cy="430" r="2.2" />
          <circle cx="836" cy="274" r="2.2" />
          <circle cx="796" cy="430" r="2.2" />
          <circle cx="660" cy="540" r="2.2" />
        </g>
        <g
          fill="none"
          stroke="var(--color-border)"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        >
          <circle cx="600" cy="370" r="46" />
          <path d="M600 324 L646 370 L600 416 L554 370 Z" />
          <path d="M600 344 L626 370 L600 396 L574 370 Z" />
        </g>
      </svg>
    </div>
  );
}
