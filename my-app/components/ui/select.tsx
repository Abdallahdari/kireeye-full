"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Plus, Search, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLanguage } from "@/components/language-provider";

/*
 * Custom dropdowns in the auth-page style: a 48px (md) or 42px (sm) field with an
 * optional leading icon and a rose focus ring, opening a white list panel.
 *
 * - <Select>   picks one value from a fixed list (city, rooms, topic…). Optional search box.
 * - <Combobox> is free text with suggestions (neighborhood): replaces <input list> + <datalist>.
 *
 * Both work controlled (value + onChange) or uncontrolled (defaultValue + name, read with
 * FormData). The list is portalled to <body> so it is never clipped by an overflow-hidden parent.
 */

export interface SelectOption {
  value: string;
  label: string;
}

type Size = "md" | "sm";
type Variant = "outline" | "bare";

const fieldBase =
  "w-full text-left font-normal outline-none transition-[border-color,box-shadow,background-color] duration-150 disabled:cursor-not-allowed disabled:opacity-60";

function fieldClass(size: Size, variant: Variant, open: boolean) {
  if (variant === "bare") return cn(fieldBase, "bg-transparent text-sm text-zinc-700");
  return cn(
    fieldBase,
    "rounded-xl border bg-white text-zinc-900",
    size === "md" ? "h-12 text-[0.95rem]" : "h-[42px] text-sm",
    open
      ? cn("border-rose-500", size === "md" ? "ring-4 ring-rose-100" : "ring-2 ring-rose-100")
      : cn(
          "border-zinc-200 hover:border-zinc-300 focus-visible:border-rose-500",
          size === "md" ? "focus-visible:ring-4 focus-visible:ring-rose-100" : "focus-visible:ring-2 focus-visible:ring-rose-100",
        ),
  );
}

/* ---------- shared popover ---------- */

interface PanelPosition {
  top: number;
  left: number;
  width: number;
  up: boolean;
  maxHeight: number;
}

const PANEL_MAX = 300;

function measure(anchor: HTMLElement): PanelPosition {
  const r = anchor.getBoundingClientRect();
  const below = window.innerHeight - r.bottom - 12;
  const above = r.top - 12;
  const up = below < 220 && above > below;
  return {
    top: up ? r.top - 6 : r.bottom + 6,
    left: r.left,
    width: Math.max(r.width, 200),
    up,
    maxHeight: Math.max(140, Math.min(PANEL_MAX, up ? above : below)),
  };
}

/** Keeps the panel glued to its anchor while open, and closes it on an outside press. */
function useFloating(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  const [pos, setPos] = useState<PanelPosition | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    function update() {
      if (anchorRef.current) setPos(measure(anchorRef.current));
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      closeRef.current();
    }
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, anchorRef, panelRef]);

  return open ? pos : null;
}

function Panel({
  pos,
  panelRef,
  children,
}: {
  pos: PanelPosition | null;
  panelRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  if (!pos || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={panelRef}
      style={{
        position: "fixed",
        top: pos.top,
        left: pos.left,
        width: pos.width,
        maxHeight: pos.maxHeight,
        transform: pos.up ? "translateY(-100%)" : undefined,
      }}
      className="z-[60] flex flex-col overflow-hidden rounded-xl border border-zinc-100 bg-white shadow-[0_18px_40px_-12px_rgba(15,42,63,0.3)]"
    >
      <div className="dash-pop-in flex min-h-0 flex-col">{children}</div>
    </div>,
    document.body,
  );
}

function OptionRow({
  id,
  label,
  selected,
  active,
  onPick,
  onHover,
}: {
  id: string;
  label: string;
  selected: boolean;
  active: boolean;
  onPick: () => void;
  onHover: () => void;
}) {
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      // Keep focus on the field: pick on pointer down, before the field would blur.
      onPointerDown={(e) => {
        e.preventDefault();
        onPick();
      }}
      onPointerMove={onHover}
      className={cn(
        "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
        active ? "bg-rose-50 text-rose-950" : "text-zinc-700",
        selected && "font-semibold text-rose-700",
      )}
    >
      <span className="truncate">{label}</span>
      {selected && <Check aria-hidden className="h-4 w-4 shrink-0 text-rose-600" />}
    </li>
  );
}

/** Items containing `q`, with those that start with it first. */
function rankMatches<T>(items: readonly T[], text: (item: T) => string, q: string): T[] {
  const starts: T[] = [];
  const contains: T[] = [];
  for (const item of items) {
    const t = text(item).toLowerCase();
    if (t.startsWith(q)) starts.push(item);
    else if (t.includes(q)) contains.push(item);
  }
  return [...starts, ...contains];
}

function scrollOptionIntoView(id: string) {
  document.getElementById(id)?.scrollIntoView({ block: "nearest" });
}

/* ---------- Select ---------- */

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  /** Show a search box at the top of the list (for long lists such as cities). */
  searchable?: boolean;
  size?: Size;
  variant?: Variant;
  className?: string;
  "aria-label"?: string;
}

export function Select({
  options,
  value: controlled,
  defaultValue = "",
  onChange,
  name,
  id,
  placeholder,
  required,
  disabled,
  icon: Icon,
  searchable,
  size = "md",
  variant = "outline",
  className,
  "aria-label": ariaLabel,
}: SelectProps) {
  const { t } = useLanguage();
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const [internal, setInternal] = useState(defaultValue);
  const value = controlled ?? internal;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const typeahead = useRef({ text: "", at: 0 });

  const pos = useFloating(open, triggerRef, panelRef, () => setOpen(false));

  const q = query.trim().toLowerCase();
  const visible = q ? rankMatches(options, (o) => o.label, q) : options;
  const selected = options.find((o) => o.value === value);

  // The panel mounts once it has been measured; then hand the cursor to its search box.
  const panelShown = pos !== null;
  useEffect(() => {
    if (panelShown && searchable) searchRef.current?.focus();
  }, [panelShown, searchable]);

  useEffect(() => {
    if (open && active >= 0) scrollOptionIntoView(optionId(active));
    // optionId is derived from a stable id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  function openList() {
    if (disabled) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }

  function pick(option: SelectOption) {
    if (controlled === undefined) setInternal(option.value);
    onChange?.(option.value);
    close();
  }

  function onListKey(e: KeyboardEvent) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => Math.min(visible.length - 1, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case "Home":
        if (!searchable) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case "End":
        if (!searchable) {
          e.preventDefault();
          setActive(visible.length - 1);
        }
        break;
      case "Enter":
        e.preventDefault();
        if (visible[active]) pick(visible[active]);
        break;
      case " ":
        if (!searchable) {
          e.preventDefault();
          if (visible[active]) pick(visible[active]);
        }
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        // Type-ahead: jump to the first option starting with the typed letters.
        if (!searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now();
          const ta = typeahead.current;
          ta.text = now - ta.at > 700 ? e.key.toLowerCase() : ta.text + e.key.toLowerCase();
          ta.at = now;
          const i = visible.findIndex((o) => o.label.toLowerCase().startsWith(ta.text));
          if (i >= 0) setActive(i);
        }
    }
  }

  function onTriggerKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (open) {
      onListKey(e);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      openList();
    }
  }

  return (
    <div className={cn("relative", variant === "outline" && "w-full", className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable && active >= 0 ? optionId(active) : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onTriggerKey}
        className={cn(
          fieldClass(size, variant, open),
          "flex items-center gap-3",
          variant === "outline" && "px-3.5",
        )}
      >
        {Icon && <Icon aria-hidden className="h-[18px] w-[18px] shrink-0 text-zinc-500" />}
        <span className={cn("min-w-0 flex-1 truncate", !selected && !value && "text-zinc-400")}>
          {selected?.label ?? placeholder ?? ""}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200",
            open && "rotate-180 text-rose-600",
          )}
        />
      </button>

      {/* Carries the value into FormData and native `required` validation. */}
      {(name || required) && (
        <input
          tabIndex={-1}
          aria-hidden
          name={name}
          required={required}
          value={value}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
          className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
        />
      )}

      {open && (
        <Panel pos={pos} panelRef={panelRef}>
          {searchable && (
            <div className="relative border-b border-zinc-100 p-1.5">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                ref={searchRef}
                type="text"
                role="searchbox"
                aria-controls={listId}
                aria-activedescendant={active >= 0 ? optionId(active) : undefined}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onListKey}
                placeholder={t("common.searchList")}
                className="h-10 w-full rounded-lg bg-zinc-50 pr-3 pl-9 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:bg-zinc-100"
              />
            </div>
          )}
          <ul id={listId} role="listbox" className="dash-scrollbar min-h-0 flex-1 overflow-y-auto p-1.5">
            {visible.map((option, i) => (
              <OptionRow
                key={option.value || "__empty"}
                id={optionId(i)}
                label={option.label}
                selected={option.value === value}
                active={i === active}
                onPick={() => pick(option)}
                onHover={() => setActive(i)}
              />
            ))}
            {visible.length === 0 && <li className="px-3 py-6 text-center text-sm text-zinc-400">{t("common.noMatches")}</li>}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/* ---------- Combobox (free text + suggestions) ---------- */

export interface ComboboxProps {
  suggestions: readonly string[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  icon?: LucideIcon;
  size?: Size;
  variant?: Variant;
  className?: string;
  inputClassName?: string;
  /** When set, typing a name that isn't a suggestion offers an "add" row that calls this. */
  onCreate?: (text: string) => void;
  /** Label of the "add" row, e.g. (text) => `Add "${text}"`. */
  createLabel?: (text: string) => string;
}

export function Combobox({
  suggestions,
  value: controlled,
  defaultValue = "",
  onChange,
  name,
  id,
  placeholder,
  required,
  minLength,
  maxLength,
  icon: Icon,
  size = "md",
  variant = "outline",
  className,
  inputClassName,
  onCreate,
  createLabel,
}: ComboboxProps) {
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const [internal, setInternal] = useState(defaultValue);
  const value = controlled ?? internal;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Show the whole list on focus; filter only once the person starts typing.
  const [typed, setTyped] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const pos = useFloating(open, wrapRef, panelRef, () => setOpen(false));

  const q = value.trim().toLowerCase();
  const visible = typed && q ? rankMatches(suggestions, (s) => s, q) : [...suggestions];
  const createText = value.trim().replace(/\s+/g, " ");
  const canCreate =
    !!onCreate && createText.length >= (minLength ?? 1) && !suggestions.some((s) => s.toLowerCase() === q);
  // The "add" row sits after the suggestions, at index visible.length.
  const rowCount = visible.length + (canCreate ? 1 : 0);
  const showPanel = open && rowCount > 0;

  useEffect(() => {
    if (showPanel && active >= 0) scrollOptionIntoView(optionId(active));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPanel, active]);

  function set(next: string) {
    if (controlled === undefined) setInternal(next);
    onChange?.(next);
  }

  function pick(s: string) {
    set(s);
    setOpen(false);
    setTyped(false);
    inputRef.current?.focus();
  }

  function create() {
    setOpen(false);
    setTyped(false);
    onCreate?.(createText);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
      } else setActive((i) => Math.min(rowCount - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && showPanel && visible[active]) {
      e.preventDefault();
      pick(visible[active]);
    } else if (e.key === "Enter" && showPanel && canCreate && active === visible.length) {
      e.preventDefault();
      create();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div
      ref={wrapRef}
      className={cn(
        "relative flex items-center gap-3",
        variant === "outline" && cn(fieldClass(size, variant, showPanel), "px-3.5 focus-within:border-rose-500", size === "md" ? "focus-within:ring-4 focus-within:ring-rose-100" : "focus-within:ring-2 focus-within:ring-rose-100"),
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="h-[18px] w-[18px] shrink-0 text-zinc-500" />}
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={showPanel ? listId : undefined}
        aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          set(e.target.value);
          setTyped(true);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => {
          setTyped(false);
          setOpen(true);
          setActive(-1);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={onKey}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-zinc-400",
          variant === "bare" && "w-full text-sm text-zinc-700 placeholder:text-zinc-500",
          inputClassName,
        )}
      />
      {showPanel && (
        <Panel pos={pos} panelRef={panelRef}>
          <ul id={listId} role="listbox" className="dash-scrollbar min-h-0 flex-1 overflow-y-auto p-1.5">
            {visible.map((s, i) => (
              <OptionRow
                key={s}
                id={optionId(i)}
                label={s}
                selected={s.toLowerCase() === q}
                active={i === active}
                onPick={() => pick(s)}
                onHover={() => setActive(i)}
              />
            ))}
            {canCreate && (
              <li
                id={optionId(visible.length)}
                role="option"
                aria-selected={false}
                onPointerDown={(e) => {
                  e.preventDefault();
                  create();
                }}
                onPointerMove={() => setActive(visible.length)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-700 transition-colors",
                  visible.length > 0 && "mt-1 border-t border-zinc-100",
                  active === visible.length ? "bg-rose-50" : "",
                )}
              >
                <Plus aria-hidden className="h-4 w-4 shrink-0" />
                <span className="truncate">{createLabel ? createLabel(createText) : createText}</span>
              </li>
            )}
          </ul>
        </Panel>
      )}
    </div>
  );
}
