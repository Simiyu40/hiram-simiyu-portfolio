import type { LanguageShare } from "@/data/portfolio";
import { formatByteCount, formatSharePercent } from "@/lib/format";

export interface LanguageBreakdownProps {
  readonly languages: readonly LanguageShare[];
}

export function LanguageBreakdown({ languages }: LanguageBreakdownProps) {
  if (languages.length === 0) {
    return (
      <p className="muted">
        GitHub returned no language byte counts for this repository.
      </p>
    );
  }

  return (
    <div className="language-breakdown">
      <div aria-hidden="true" className="lang-bar">
        {languages.map((language, index) => (
          <span
            className={`lang-segment lang-tone-${Math.min(index, 4)}`}
            key={language.name}
            style={{ width: `${(language.share * 100).toFixed(2)}%` }}
          />
        ))}
      </div>
      <ul className="lang-list">
        {languages.map((language, index) => (
          <li className="lang-row" key={language.name}>
            <span
              aria-hidden="true"
              className={`lang-key lang-tone-${Math.min(index, 4)}`}
            />
            <span className="lang-name">{language.name}</span>
            <span className="lang-meta">
              {formatSharePercent(language.share)} ·{" "}
              {formatByteCount(language.bytes)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
