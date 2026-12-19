import type { ReactNode } from "react";

import { toSafeHttpUrl } from "@/lib/format";

interface ParsedList {
  readonly ordered: boolean;
  readonly start: number;
  readonly items: {
    readonly depth: number;
    readonly content: string;
  }[];
}

const FENCE_PATTERN = /^\s*(`{3,}|~{3,})\s*([^\s`]*)?.*$/;
const LIST_ITEM_PATTERN = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEADING_PATTERN = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const HTML_ONLY_LINE_PATTERN = /^<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^>]*)?\/?>$/;
const HORIZONTAL_RULE_PATTERN = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;

function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    })
    .replace(/&#(\d+);/g, (match, decimal: string) => {
      const code = Number.parseInt(decimal, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&hellip;/gi, "…")
    .replace(/&lsquo;/gi, "‘")
    .replace(/&rsquo;/gi, "’")
    .replace(/&ldquo;/gi, "“")
    .replace(/&rdquo;/gi, "”");
}

function cleanInlineHtml(input: string): string {
  let text = input;
  text = text.replace(/<br\s*\/?>/gi, " ");
  text = text.replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "");
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  text = text.replace(/!\[[^\]]*\]\[[^\]]*\]/g, "");
  text = text.replace(/<img\b[^>]*>/gi, "");
  text = text.replace(
    /<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')?[^>]*>([\s\S]*?)<\/a>/gi,
    (match, doubleQuoted: string | undefined, singleQuoted: string | undefined, inner: string) => {
      const href = doubleQuoted ?? singleQuoted;
      const label = cleanInlineHtml(inner).trim();
      if (!href || !label) return label;
      return `[${label}](${href})`;
    },
  );
  text = text.replace(/<(https?:\/\/[^>\s]+)>/gi, "[$1]($1)");
  text = text.replace(/<\/?[A-Za-z][^>]*>/g, " ");
  return decodeEntities(text);
}

function isBlankInline(raw: string): boolean {
  const cleaned = cleanInlineHtml(raw)
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_~`#>]/g, "")
    .replace(/\s+/g, "");
  return cleaned.length === 0;
}

function renderFormattedText(
  text: string,
  keyPrefix: string,
  allowLinks: boolean,
): ReactNode[] {
  interface InlinePattern {
    readonly kind: "link" | "strong" | "emphasis" | "strike";
    readonly pattern: RegExp;
  }

  const patterns: readonly InlinePattern[] = [
    ...(allowLinks
      ? [
          {
            kind: "link" as const,
            pattern: /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/y,
          },
        ]
      : []),
    { kind: "strong", pattern: /\*\*([^*]+)\*\*/y },
    { kind: "strong", pattern: /__([^_]+)__/y },
    { kind: "strike", pattern: /~~([^~]+)~~/y },
    { kind: "emphasis", pattern: /\*([^*\n]+)\*/y },
    {
      kind: "emphasis",
      pattern: /(?<![A-Za-z0-9_])_([^_\n]+)_(?![A-Za-z0-9_])/y,
    },
  ];

  const nodes: ReactNode[] = [];
  let buffer = "";
  let nodeIndex = 0;
  let index = 0;

  const flushBuffer = (): void => {
    if (!buffer) return;
    nodes.push(buffer);
    buffer = "";
  };

  while (index < text.length) {
    const character = text[index];
    if (character === "\\" && index + 1 < text.length) {
      const nextCharacter = text[index + 1];
      if (nextCharacter && /[\\`*_{}[\]()#+\-.!~]/.test(nextCharacter)) {
        buffer += nextCharacter;
        index += 2;
        continue;
      }
    }

    let matched = false;
    for (const { kind, pattern } of patterns) {
      pattern.lastIndex = index;
      const match = pattern.exec(text);
      if (!match || match[0].length === 0) continue;

      const inner = match[1] ?? "";
      if (kind === "link") {
        const href = toSafeHttpUrl(match[2] ?? "");
        const labelNodes = renderFormattedText(
          inner,
          `${keyPrefix}-${nodeIndex}-label`,
          false,
        );
        flushBuffer();
        nodes.push(
          href ? (
            <a
              className="md-link"
              href={href}
              key={`${keyPrefix}-${nodeIndex}`}
              rel="noopener noreferrer"
            >
              {labelNodes}
            </a>
          ) : (
            <span key={`${keyPrefix}-${nodeIndex}`}>{labelNodes}</span>
          ),
        );
        nodeIndex += 1;
      } else {
        const innerNodes = renderFormattedText(
          inner,
          `${keyPrefix}-${nodeIndex}-inner`,
          allowLinks,
        );
        flushBuffer();
        nodes.push(
          kind === "strong" ? (
            <strong key={`${keyPrefix}-${nodeIndex}`}>{innerNodes}</strong>
          ) : kind === "emphasis" ? (
            <em key={`${keyPrefix}-${nodeIndex}`}>{innerNodes}</em>
          ) : (
            <del key={`${keyPrefix}-${nodeIndex}`}>{innerNodes}</del>
          ),
        );
        nodeIndex += 1;
      }

      index += match[0].length;
      matched = true;
      break;
    }

    if (!matched) {
      buffer += text[index] ?? "";
      index += 1;
    }
  }

  flushBuffer();
  return nodes;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const segments = text.split(/(`[^`\n]+`)/g);
  const nodes: ReactNode[] = [];

  segments.forEach((segment, segmentIndex) => {
    if (!segment) return;
    if (segment.startsWith("`") && segment.endsWith("`") && segment.length >= 2) {
      nodes.push(
        <code className="md-inline-code" key={`${keyPrefix}-code-${segmentIndex}`}>
          {segment.slice(1, -1)}
        </code>,
      );
      return;
    }
    const cleaned = cleanInlineHtml(segment);
    if (!cleaned) return;
    nodes.push(
      ...renderFormattedText(cleaned, `${keyPrefix}-text-${segmentIndex}`, true),
    );
  });

  return nodes;
}

function inspectHeadings(lines: readonly string[]): {
  readonly firstH1Index: number | null;
  readonly firstH1Text: string | null;
  readonly headingLevelMap: ReadonlyMap<number, 3 | 4 | 5 | 6>;
} {
  let fenceCharacter: string | null = null;
  let firstH1Index: number | null = null;
  let firstH1Text: string | null = null;
  const remainingLevels: number[] = [];

  lines.forEach((rawLine, lineIndex) => {
    const fenceMatch = rawLine.match(FENCE_PATTERN);
    if (fenceMatch?.[1]) {
      const character = fenceMatch[1][0] ?? "`";
      if (fenceCharacter === null) fenceCharacter = character;
      else if (fenceCharacter === character) fenceCharacter = null;
      return;
    }
    if (fenceCharacter !== null) return;

    const headingMatch = rawLine.match(HEADING_PATTERN);
    const rawLevel = headingMatch?.[1]?.length;
    const headingText = headingMatch?.[2];
    if (!rawLevel || !headingText) return;
    if (rawLevel === 1 && firstH1Index === null) {
      firstH1Index = lineIndex;
      firstH1Text = headingText;
      return;
    }
    remainingLevels.push(rawLevel);
  });

  // Map only the heading levels that actually occur to consecutive output
  // levels below the page h1 so the rendered document never skips a level.
  const distinctLevels = [...new Set(remainingLevels)].sort((a, b) => a - b);
  const headingLevelMap = new Map<number, 3 | 4 | 5 | 6>();
  distinctLevels.forEach((level, index) => {
    const mapped = Math.min(3 + index, 6) as 3 | 4 | 5 | 6;
    headingLevelMap.set(level, mapped);
  });

  return { firstH1Index, firstH1Text, headingLevelMap };
}

function mapHeadingLevel(
  level: number,
  headingLevelMap: ReadonlyMap<number, 3 | 4 | 5 | 6>,
): 3 | 4 | 5 | 6 {
  return headingLevelMap.get(level) ?? 3;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  return /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|") && !value.endsWith("\\|")) value = value.slice(0, -1);

  const cells: string[] = [];
  let current = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index] ?? "";
    if (character === "\\" && value[index + 1] === "|") {
      current += "|";
      index += 1;
      continue;
    }
    if (character === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += character;
  }
  cells.push(current.trim());
  return cells;
}

function parseListItems(lines: readonly string[], startIndex: number): {
  readonly items: readonly {
    readonly depth: number;
    readonly ordered: boolean;
    readonly number: number | null;
    readonly content: string;
  }[];
  readonly nextIndex: number;
} {
  const items: {
    depth: number;
    ordered: boolean;
    number: number | null;
    content: string;
  }[] = [];
  let index = startIndex;
  let baseIndent: number | null = null;

  while (index < lines.length) {
    const rawLine = lines[index] ?? "";
    if (!rawLine.trim()) break;
    if (FENCE_PATTERN.test(rawLine)) break;

    const listMatch = rawLine.match(LIST_ITEM_PATTERN);
    if (listMatch) {
      const indentText = listMatch[1] ?? "";
      const marker = listMatch[2] ?? "-";
      const content = listMatch[3] ?? "";
      const indent = indentText.replace(/\t/g, "  ").length;
      baseIndent ??= indent;
      const ordered = /\d/.test(marker);
      const number = ordered ? Number.parseInt(marker, 10) : null;
      items.push({
        depth: Math.max(0, Math.floor((indent - baseIndent) / 2)),
        ordered,
        number: Number.isFinite(number) ? number : null,
        content,
      });
      index += 1;
      continue;
    }

    const trimmed = rawLine.trim();
    if (
      items.length > 0 &&
      /^\s{2,}\S/.test(rawLine) &&
      !trimmed.startsWith("```") &&
      !trimmed.startsWith("~~~") &&
      !trimmed.startsWith("|") &&
      !trimmed.startsWith(">")
    ) {
      const previous = items[items.length - 1];
      if (previous) previous.content = `${previous.content} ${trimmed}`;
      index += 1;
      continue;
    }
    break;
  }

  return { items, nextIndex: index };
}

function groupLists(
  items: ReturnType<typeof parseListItems>["items"],
): ParsedList[] {
  const groups: ParsedList[] = [];
  for (const item of items) {
    const lastGroup = groups[groups.length - 1];
    if (!lastGroup || lastGroup.ordered !== item.ordered) {
      groups.push({
        ordered: item.ordered,
        start: item.ordered ? (item.number ?? 1) : 1,
        items: [{ depth: item.depth, content: item.content }],
      });
      continue;
    }
    lastGroup.items.push({ depth: item.depth, content: item.content });
  }
  return groups;
}

interface ParseContext {
  readonly headingLevelMap: ReadonlyMap<number, 3 | 4 | 5 | 6>;
  readonly headingState: { previousLevel: number };
  readonly skipLineIndex: number;
  readonly depth: number;
}

function isBlockStart(lines: readonly string[], index: number): boolean {
  const rawLine = lines[index] ?? "";
  const trimmed = rawLine.trim();
  if (!trimmed) return true;
  if (FENCE_PATTERN.test(rawLine)) return true;
  if (HEADING_PATTERN.test(rawLine)) return true;
  if (HORIZONTAL_RULE_PATTERN.test(rawLine)) return true;
  if (trimmed.startsWith(">")) return true;
  if (LIST_ITEM_PATTERN.test(rawLine)) return true;
  if (HTML_ONLY_LINE_PATTERN.test(trimmed)) return true;
  const nextLine = lines[index + 1];
  if (trimmed.includes("|") && nextLine && isTableSeparator(nextLine)) return true;
  return false;
}

function renderTaskPrefix(content: string): {
  readonly content: string;
  readonly taskState: "checked" | "unchecked" | null;
} {
  const match = content.match(/^\[([ xX])\]\s+(.*)$/);
  if (!match) return { content, taskState: null };
  const marker = match[1] ?? "";
  return {
    content: match[2] ?? "",
    taskState: marker.toLowerCase() === "x" ? "checked" : "unchecked",
  };
}

function parseBlocks(
  lines: readonly string[],
  startIndex: number,
  context: ParseContext,
  keyPrefix: string,
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let index = startIndex;
  let blockCounter = 0;

  const nextKey = (prefix: string): string => {
    const key = `${keyPrefix}-${prefix}-${blockCounter}`;
    blockCounter += 1;
    return key;
  };

  while (index < lines.length) {
    if (index === context.skipLineIndex) {
      index += 1;
      continue;
    }

    const rawLine = lines[index] ?? "";
    const trimmed = rawLine.trim();
    if (!trimmed) {
      index += 1;
      continue;
    }

    const fenceMatch = rawLine.match(FENCE_PATTERN);
    if (fenceMatch?.[1]) {
      const marker = fenceMatch[1];
      const fenceCharacter = marker[0] ?? "`";
      const minimumLength = marker.length;
      const language = (fenceMatch[2] ?? "").replace(/[^A-Za-z0-9_+#.-]/g, "");
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length) {
        const candidate = lines[index] ?? "";
        const closing = candidate.trim().match(/^(`{3,}|~{3,})\s*$/);
        const closingMarker = closing?.[1];
        if (
          closingMarker &&
          closingMarker[0] === fenceCharacter &&
          closingMarker.length >= minimumLength
        ) {
          index += 1;
          break;
        }
        codeLines.push(candidate);
        index += 1;
      }
      const key = nextKey("pre");
      nodes.push(
        <pre
          aria-label={language ? `${language} code block` : "Code block"}
          className="md-pre"
          data-lenis-prevent=""
          key={key}
          tabIndex={0}
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (HTML_ONLY_LINE_PATTERN.test(trimmed)) {
      index += 1;
      continue;
    }

    const headingMatch = rawLine.match(HEADING_PATTERN);
    if (headingMatch) {
      const rawLevel = headingMatch[1]?.length ?? 1;
      const headingText = headingMatch[2] ?? "";
      const desiredLevel = mapHeadingLevel(rawLevel, context.headingLevelMap);
      const mappedLevel = Math.min(
        desiredLevel,
        context.headingState.previousLevel + 1,
      ) as 3 | 4 | 5 | 6;
      context.headingState.previousLevel = mappedLevel;
      const key = nextKey("heading");
      const children = renderInline(headingText, `${key}-inline`);

      if (mappedLevel === 3) {
        nodes.push(
          <h3 className="md-heading md-h3" key={key}>
            {children}
          </h3>,
        );
      } else if (mappedLevel === 4) {
        nodes.push(
          <h4 className="md-heading md-h4" key={key}>
            {children}
          </h4>,
        );
      } else if (mappedLevel === 5) {
        nodes.push(
          <h5 className="md-heading md-h5" key={key}>
            {children}
          </h5>,
        );
      } else {
        nodes.push(
          <h6 className="md-heading md-h6" key={key}>
            {children}
          </h6>,
        );
      }
      index += 1;
      continue;
    }

    if (HORIZONTAL_RULE_PATTERN.test(rawLine)) {
      nodes.push(<hr className="md-rule" key={nextKey("rule")} />);
      index += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (index < lines.length) {
        const candidate = (lines[index] ?? "").trim();
        if (!candidate.startsWith(">")) break;
        quoteLines.push(candidate.replace(/^>\s?/, ""));
        index += 1;
      }
      const key = nextKey("quote");
      const children =
        context.depth < 3
          ? parseBlocks(
              quoteLines,
              0,
              {
                headingLevelMap: context.headingLevelMap,
                headingState: context.headingState,
                skipLineIndex: -1,
                depth: context.depth + 1,
              },
              `${key}-inner`,
            )
          : [<p key={`${key}-p`}>{renderInline(quoteLines.join(" "), `${key}-p`)}</p>];
      nodes.push(
        <blockquote className="md-quote" key={key}>
          {children}
        </blockquote>,
      );
      continue;
    }

    const nextLine = lines[index + 1];
    if (trimmed.includes("|") && nextLine && isTableSeparator(nextLine)) {
      const headerCells = splitTableRow(rawLine);
      const columnCount = Math.max(1, headerCells.length);
      const bodyRows: string[][] = [];
      index += 2;
      while (index < lines.length) {
        const candidate = lines[index] ?? "";
        const candidateTrimmed = candidate.trim();
        if (!candidateTrimmed || !candidateTrimmed.includes("|")) break;
        if (HTML_ONLY_LINE_PATTERN.test(candidateTrimmed)) break;
        bodyRows.push(splitTableRow(candidate));
        index += 1;
      }
      const key = nextKey("table");
      nodes.push(
        <div
          aria-label="Scrollable table"
          className="md-table-wrap"
          data-lenis-prevent=""
          key={key}
          role="region"
          tabIndex={0}
        >
          <table className="md-table">
            <thead>
              <tr>
                {headerCells.map((cell, cellIndex) => (
                  <th key={`${key}-h-${cellIndex}`} scope="col">
                    {renderInline(cell, `${key}-h-${cellIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rowIndex) => (
                <tr key={`${key}-r-${rowIndex}`}>
                  {Array.from({ length: columnCount }, (_, cellIndex) => (
                    <td key={`${key}-r-${rowIndex}-c-${cellIndex}`}>
                      {renderInline(row[cellIndex] ?? "", `${key}-r-${rowIndex}-c-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (LIST_ITEM_PATTERN.test(rawLine)) {
      const parsed = parseListItems(lines, index);
      const groups = groupLists(parsed.items);
      const key = nextKey("list");

      groups.forEach((group, groupIndex) => {
        const listKey = `${key}-${groupIndex}`;
        const listItems = group.items.map((item, itemIndex) => {
          const keyForItem = `${listKey}-i-${itemIndex}`;
          const { content, taskState } = renderTaskPrefix(item.content);
          const depthClass =
            item.depth > 0 ? ` md-list-item-nested md-list-depth-${Math.min(item.depth, 3)}` : "";
          return (
            <li className={`md-list-item${depthClass}`} key={keyForItem}>
              {taskState ? (
                <>
                  <span aria-hidden="true" className="md-task-box">
                    {taskState === "checked" ? "☑" : "☐"}
                  </span>
                  <span className="sr-only">
                    {taskState === "checked" ? "Checked: " : "Unchecked: "}
                  </span>
                </>
              ) : null}
              {renderInline(content, keyForItem)}
            </li>
          );
        });

        nodes.push(
          group.ordered ? (
            <ol className="md-list" key={listKey} start={group.start}>
              {listItems}
            </ol>
          ) : (
            <ul className="md-list" key={listKey}>
              {listItems}
            </ul>
          ),
        );
      });

      index = parsed.nextIndex;
      continue;
    }

    const paragraphLines: string[] = [rawLine];
    index += 1;
    while (index < lines.length) {
      if (index === context.skipLineIndex) break;
      if (isBlockStart(lines, index)) break;
      paragraphLines.push(lines[index] ?? "");
      index += 1;
    }
    const paragraphText = paragraphLines.map((line) => line.trim()).join(" ");
    if (isBlankInline(paragraphText)) continue;
    const key = nextKey("p");
    nodes.push(
      <p className="md-p" key={key}>
        {renderInline(paragraphText, key)}
      </p>,
    );
  }

  return nodes;
}

export interface MarkdownContentProps {
  readonly content: string;
  readonly idPrefix: string;
}

/**
 * Renders recorded repository README markdown as React elements. Raw HTML is
 * stripped, links are restricted to http(s)/mailto, and remote images/badges
 * are not loaded. No raw HTML is injected into the document.
 */
export function MarkdownContent({ content, idPrefix }: MarkdownContentProps) {
  const normalized = content.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "");
  const lines = normalized.split("\n");
  const { firstH1Index, firstH1Text, headingLevelMap } = inspectHeadings(lines);
  const blocks = parseBlocks(
    lines,
    0,
    {
      headingLevelMap,
      headingState: { previousLevel: 2 },
      skipLineIndex: firstH1Index ?? -1,
      depth: 0,
    },
    idPrefix,
  );

  return (
    <div className="prose md-content">
      {firstH1Text ? (
        <p className="md-doc-title">{renderInline(firstH1Text, `${idPrefix}-title`)}</p>
      ) : null}
      {blocks}
    </div>
  );
}
