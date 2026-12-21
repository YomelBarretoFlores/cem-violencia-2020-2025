import { Check, ChevronDown } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  id?: string;
  /** Visible label rendered by the select itself; use labelledBy when the label lives elsewhere. */
  label?: ReactNode;
  labelledBy?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  size?: "md" | "sm";
  className?: string;
}

const MAX_HEIGHT = 288;
const TYPEAHEAD_MS = 600;

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Select-only combobox (WAI-ARIA APG): focus stays on the trigger, the listbox is driven by aria-activedescendant.
export function Select({ id, label, labelledBy, value, options, onChange, disabled, size = "md", className }: SelectProps) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const labelId = `${baseId}-label`;
  const listId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const trigger = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [placement, setPlacement] = useState<CSSProperties>({});
  const [container, setContainer] = useState<Element | null>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];
  const enabled = (index: number) => !!options[index] && !options[index].disabled;

  const openAt = (index: number) => {
    if (disabled) return;
    setContainer(trigger.current?.closest('[role="dialog"]') ?? document.body);
    setActive(index);
    setOpen(true);
  };
  const close = useCallback(() => setOpen(false), []);

  const firstEnabled = () => options.findIndex((o) => !o.disabled);
  const lastEnabled = () => options.findLastIndex((o) => !o.disabled);
  const step = (from: number, delta: number) => {
    let next = from + delta;
    while (next >= 0 && next < options.length && !enabled(next)) next += delta > 0 ? 1 : -1;
    return enabled(next) ? next : from;
  };
  const jump = (from: number, delta: number) => {
    const target = Math.min(options.length - 1, Math.max(0, from + delta));
    if (enabled(target)) return target;
    const forward = step(target, 1);
    return forward !== target || enabled(forward) ? forward : step(target, -1);
  };

  function commit(index: number) {
    if (!enabled(index)) return;
    const next = options[index];
    if (next && next.value !== value) onChange(next.value);
    close();
  }

  function typeahead(char: string) {
    const now = Date.now();
    const buffer = now - typed.current.at > TYPEAHEAD_MS ? char : typed.current.text + char;
    typed.current = { text: buffer, at: now };
    const needle = fold(buffer);
    const start = open ? active : selectedIndex;
    const repeated = [...needle].every((c) => c === needle[0]);
    const key = repeated ? needle.slice(0, 1) : needle;
    const from = repeated ? start + 1 : Math.max(start, 0);
    const order = [...options.keys()].map((i) => (from + i) % options.length);
    const hit = order.find((i) => enabled(i) && fold(options[i]?.label ?? "").startsWith(key));
    if (hit === undefined) return;
    if (open) setActive(hit);
    else openAt(hit);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled || event.nativeEvent.isComposing) return;
    const { key } = event;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        const fallback = key === "ArrowUp" ? lastEnabled() : firstEnabled();
        openAt(enabled(selectedIndex) ? selectedIndex : fallback);
      } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        typeahead(key);
      }
      return;
    }
    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((a) => step(a, 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (event.altKey) commit(active);
        else setActive((a) => step(a, -1));
        break;
      case "Home":
        event.preventDefault();
        setActive(firstEnabled());
        break;
      case "End":
        event.preventDefault();
        setActive(lastEnabled());
        break;
      case "PageDown":
        event.preventDefault();
        setActive((a) => jump(a, 10));
        break;
      case "PageUp":
        event.preventDefault();
        setActive((a) => jump(a, -10));
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        commit(active);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case "Tab":
        commit(active);
        break;
      default:
        if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          typeahead(key);
        }
    }
  }

  // The popup is fixed to the viewport so overflow-clipping ancestors (the drawer body) never cut it.
  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const up = below < 200 && above > below;
    setPlacement({
      left: rect.left,
      minWidth: rect.width,
      maxHeight: Math.min(MAX_HEIGHT, up ? above : below),
      ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: Event) => {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !list.current?.contains(target)) close();
    };
    const onScroll = (event: Event) => {
      if (!list.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  useEffect(() => {
    if (open && active >= 0) document.getElementById(optionId(active))?.scrollIntoView?.({ block: "nearest" });
    // optionId is derived from baseId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active, baseId]);

  const labelRef = labelledBy ?? (label ? labelId : undefined);

  return (
    <div className={cn("relative min-w-0", className)}>
      {label && (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      )}
      <div
        ref={trigger}
        id={baseId}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-labelledby={labelRef}
        aria-disabled={disabled || undefined}
        data-value={value}
        onClick={() => (open ? close() : openAt(enabled(selectedIndex) ? selectedIndex : firstEnabled()))}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!list.current?.contains(event.relatedTarget as Node | null)) close();
        }}
        className={cn(
          "flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-line-strong bg-surface px-2.5 text-left text-body text-ink outline-none transition-colors hover:border-accent/50",
          "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25",
          size === "md" ? "h-10 lg:h-9" : "h-9",
          open && "border-accent ring-2 ring-accent/25",
          disabled && "cursor-not-allowed opacity-50 hover:border-line-strong",
        )}
      >
        <span className="truncate">{selected?.label ?? ""}</span>
        <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-ink-muted transition-transform duration-150", open && "rotate-180")} />
      </div>
      {open &&
        container &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-labelledby={labelRef}
            style={placement}
            className="fixed z-50 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-lift transition duration-100 starting:-translate-y-1 starting:opacity-0"
          >
            {options.map((option, index) => (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={index === selectedIndex}
                aria-disabled={option.disabled || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => !option.disabled && index !== active && setActive(index)}
                onClick={() => commit(index)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-body text-ink",
                  index === active && "bg-accent-soft",
                  index === selectedIndex && "font-medium text-accent-strong",
                  option.disabled && "cursor-not-allowed text-ink-muted opacity-50",
                )}
              >
                <span>{option.label}</span>
                {index === selectedIndex && <Check aria-hidden className="size-4 shrink-0 text-accent" />}
              </li>
            ))}
          </ul>,
          container,
        )}
    </div>
  );
}
