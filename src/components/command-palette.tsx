"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

import { toggleColorTheme } from "@/components/theme-toggle";
import {
  decrementExperienceOverlay,
  incrementExperienceOverlay,
} from "@/lib/experience-state";

export type CommandPaletteItem = {
  readonly id: string;
  readonly group: string;
  readonly label: string;
  readonly description?: string;
} & (
  | { readonly href: string; readonly action?: never }
  | { readonly action: "toggle-theme"; readonly href?: never }
);

export interface CommandPaletteProps {
  readonly items: readonly CommandPaletteItem[];
}

const DIALOG_ID = "command-palette-dialog";

function searchableText(item: CommandPaletteItem): string {
  return `${item.group} ${item.label} ${item.description ?? ""} ${
    item.href ?? item.action ?? ""
  }`.toLowerCase();
}

function PaletteDialog({
  items,
  onClose,
}: {
  readonly items: readonly CommandPaletteItem[];
  readonly onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const idPrefix = useId().replace(/:/g, "");
  const titleId = `${idPrefix}-title`;
  const inputId = `${idPrefix}-input`;
  const helpId = `${idPrefix}-help`;
  const listId = `${idPrefix}-list`;
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [showCommands, setShowCommands] = useState(false);
  const navigatedRef = useRef(false);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return items;
    return items.filter((item) => {
      const haystack = searchableText(item);
      return tokens.every((token) => haystack.includes(token));
    });
  }, [items, query]);

  const activeItem = filtered[activeIndex];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    inputRef.current?.focus({ preventScroll: true });
    // Populate the command list on the next frame so the dialog shell paints
    // immediately, and defer the Lenis overlay stop past the same paint.
    const populateFrame = requestAnimationFrame(() => {
      setShowCommands(true);
    });
    let overlayApplied = false;
    const overlayFrame = requestAnimationFrame(() => {
      incrementExperienceOverlay();
      overlayApplied = true;
      window.dispatchEvent(new CustomEvent("hiram:overlay", { detail: true }));
    });
    return () => {
      cancelAnimationFrame(populateFrame);
      cancelAnimationFrame(overlayFrame);
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
      if (overlayApplied) {
        decrementExperienceOverlay();
        window.dispatchEvent(new CustomEvent("hiram:overlay", { detail: false }));
      }
    };
  }, []);

  useEffect(() => {
    if (!showCommands) return;
    if (!navigatedRef.current) {
      navigatedRef.current = true;
      return;
    }
    if (!activeItem) return;
    document
      .getElementById(`${idPrefix}-option-${activeItem.id}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeItem, idPrefix, showCommands]);

  function optionId(item: CommandPaletteItem): string {
    return `${idPrefix}-option-${item.id}`;
  }

  function execute(item: CommandPaletteItem) {
    onClose();
    if (item.action === "toggle-theme") {
      toggleColorTheme();
      return;
    }
    if (item.href.startsWith("/")) {
      router.push(item.href);
      return;
    }
    window.location.assign(item.href);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (filtered.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (index) => (index - 1 + filtered.length) % filtered.length,
      );
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(filtered.length - 1);
    } else if (event.key === "Enter") {
      const item = filtered[activeIndex];
      if (item) {
        event.preventDefault();
        execute(item);
      }
    }
  }

  function handleDialogKeyDown(
    event: React.KeyboardEvent<HTMLDialogElement>,
  ) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;

    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }

    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) onClose();
  }

  const resultSummary = !showCommands
    ? ""
    : filtered.length === 0
      ? query.trim()
        ? `No commands match ${query.trim()}.`
        : "No commands available."
      : `${filtered.length} command${filtered.length === 1 ? "" : "s"} available.`;

  return (
    <dialog
      aria-labelledby={titleId}
      className="command-palette"
      id={DIALOG_ID}
      onClick={handleDialogClick}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={handleDialogKeyDown}
      ref={dialogRef}
    >
      <div className="palette-panel">
        <h2 className="sr-only" id={titleId}>
          Command palette
        </h2>
        <div className="palette-search">
          <Search
            aria-hidden="true"
            className="palette-search-icon"
            size={18}
            strokeWidth={2}
          />
          <label className="sr-only" htmlFor={inputId}>
            Search commands
          </label>
          <input
            aria-activedescendant={
              showCommands && activeItem ? optionId(activeItem) : undefined
            }
            aria-autocomplete="list"
            aria-controls={listId}
            aria-describedby={helpId}
            aria-expanded={showCommands && filtered.length > 0}
            autoComplete="off"
            className="palette-input"
            id={inputId}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search pages, projects, and contact options"
            ref={inputRef}
            role="combobox"
            spellCheck={false}
            type="text"
            value={query}
          />
          <button
            aria-label="Close command palette"
            className="palette-close"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={18} strokeWidth={2} />
          </button>
        </div>
        <p className="sr-only" id={helpId}>
          Type to filter commands. Use the up and down arrow keys to choose a
          result and press Enter to run it. Press Escape to close.
        </p>
        <p aria-live="polite" className="sr-only" role="status">
          {resultSummary}
        </p>
        <ul
          aria-label="Commands"
          className="palette-results"
          data-lenis-prevent=""
          hidden={!showCommands || filtered.length === 0}
          id={listId}
          role="listbox"
        >
          {showCommands && filtered.map((item, index) => {
            const isActive = index === activeIndex;
            const isExternal = item.href?.startsWith("http") ?? false;
            return (
              <li
                aria-selected={isActive}
                className={`palette-option${isActive ? " is-active" : ""}`}
                id={optionId(item)}
                key={item.id}
                onClick={() => execute(item)}
                onMouseEnter={() => setActiveIndex(index)}
                role="option"
              >
                <span className="palette-option-main">
                  <span className="palette-option-label">{item.label}</span>
                  <span className="palette-option-meta">
                    {item.group}
                    {item.description ? ` · ${item.description}` : ""}
                  </span>
                </span>
                <span aria-hidden="true" className="palette-option-mark">
                  {item.action ? "↵" : isExternal ? "↗" : "→"}
                </span>
              </li>
            );
          })}
        </ul>
        {showCommands && filtered.length === 0 ? (
          <p className="palette-empty">
            No commands found. Try a project name, category, or contact
            channel.
          </p>
        ) : null}
        <div aria-hidden="true" className="palette-footer">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Navigate
          </span>
          <span>
            <kbd>Enter</kbd> Run
          </span>
          <span>
            <kbd>Esc</kbd> Close
          </span>
        </div>
      </div>
    </dialog>
  );
}

export function CommandPalette({ items }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const openPalette = useCallback(() => {
    const active = document.activeElement;
    previousFocusRef.current =
      active instanceof HTMLElement && active !== document.body
        ? active
        : triggerRef.current;
    setOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (open) return;
    const target = previousFocusRef.current;
    previousFocusRef.current = null;
    if (target?.isConnected) {
      target.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        if (open) {
          closePalette();
        } else {
          openPalette();
        }
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [closePalette, open, openPalette]);

  return (
    <>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        aria-label="Open command palette"
        className="palette-trigger"
        onClick={() => (open ? closePalette() : openPalette())}
        ref={triggerRef}
        type="button"
      >
        <Search aria-hidden="true" size={18} strokeWidth={2} />
        <span className="palette-trigger-label">Palette</span>
        <kbd aria-hidden="true" className="palette-shortcut">
          Ctrl K
        </kbd>
      </button>
      {open ? <PaletteDialog items={items} onClose={closePalette} /> : null}
    </>
  );
}
