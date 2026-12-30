"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { findByText, pressKey, type ListState } from "@/components/select-keys";

const TYPING_PAUSE_MS = 600;
const never = () => () => {};

interface Props {
  id: string;
  label: string;
  name: string;
  value: string;
  options: [value: string, text: string][];
  /** Shown while no option is chosen. */
  placeholder?: string;
  /** Submit the surrounding form as soon as an option is chosen. */
  submitOnChange?: boolean;
  /** Id of the error message, when the field has one. */
  errorId?: string;
}

/**
 * Dropdown in the site's own design. The server sends a plain `<select>`, which stays in place
 * without JavaScript; afterwards it follows the ARIA "select-only combobox" pattern.
 */
export function Select({ id, label, name, value, options, placeholder, submitOnChange, errorId }: Props) {
  const interactive = useSyncExternalStore(never, () => true, () => false);
  const [chosen, setChosen] = useState(value);
  const [given, setGiven] = useState(value);
  const [list, setList] = useState<ListState>({ open: false, active: 0 });
  const [above, setAbove] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  // Follow the URL (back button, "all jobs" link) without losing keyboard focus.
  if (given !== value) {
    setGiven(value);
    setChosen(value);
  }

  useEffect(() => {
    if (list.open) popup.current?.children[list.active]?.scrollIntoView({ block: "nearest" });
  }, [list]);

  const index = options.findIndex(([v]) => v === chosen);
  const listId = `${id}-list`;
  const labelId = `${id}-label`;
  const error = errorId ? { "aria-invalid": true, "aria-describedby": errorId } : {};

  function show(next: ListState) {
    if (next.open && !list.open && button.current) {
      const { top, bottom } = button.current.getBoundingClientRect();
      const needed = Math.min(options.length * 48 + 16, 320);
      setAbove(window.innerHeight - bottom < needed && top > window.innerHeight - bottom);
    }
    setList(next);
  }

  function choose(at: number) {
    const next = options[at]?.[0];
    setList({ open: false, active: at });
    if (next === undefined || next === chosen) return;
    flushSync(() => setChosen(next)); // The hidden input must hold the new value before the form is read.
    if (submitOnChange) input.current?.form?.requestSubmit();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const current = list.open ? list : { open: false, active: Math.max(index, 0) };
    const next = pressKey(event.key, current, options.length);
    if (next) {
      if (event.key !== "Tab") event.preventDefault();
      if (next.choose) choose(next.active);
      else show({ open: next.open, active: next.active });
    } else if (event.key.length === 1) {
      const text = event.timeStamp - typed.current.at < TYPING_PAUSE_MS ? typed.current.text + event.key : event.key;
      typed.current = { text, at: event.timeStamp };
      // A longer text may still fit the highlighted option; a first letter moves on to the next one.
      const found = findByText(options.map(([, t]) => t), text, text.length > 1 || !list.open ? current.active - 1 + options.length : current.active);
      if (found >= 0) show({ open: true, active: found });
    }
  }

  const caption = (
    <label id={labelId} htmlFor={id} className="block text-[0.95rem] font-medium">
      {label}
    </label>
  );

  if (!interactive) {
    return (
      <div className="min-w-0">
        {caption}
        <span className="relative mt-1 block">
          <select id={id} name={name} defaultValue={value} className="field appearance-none pr-10 aria-invalid:border-alert" {...error}>
            {placeholder && <option value="">{placeholder}</option>}
            {options.map(([v, text]) => (
              <option key={v} value={v}>
                {text}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-3.5 right-3 size-5 text-brand" aria-hidden="true" />
        </span>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {caption}
      <div className="relative mt-1">
        <input ref={input} type="hidden" name={name} value={chosen} />
        <button
          ref={button}
          id={id}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={list.open}
          aria-controls={listId}
          aria-labelledby={labelId}
          aria-activedescendant={list.open ? `${listId}-${list.active}` : undefined}
          onClick={() => show({ open: !list.open, active: Math.max(index, 0) })}
          onKeyDown={onKeyDown}
          onKeyUp={(event) => event.key === " " && event.preventDefault()}
          onBlur={() => setList((l) => ({ ...l, open: false }))}
          className={`field flex items-center justify-between gap-2 text-left ${list.open ? "border-brand" : "hover:border-brand aria-invalid:border-alert"}`}
          {...error}
        >
          <span className={`truncate ${index < 0 ? "text-muted" : ""}`}>{options[index]?.[1] ?? placeholder}</span>
          <ChevronDown className={`size-5 shrink-0 text-brand transition-transform duration-150 ${list.open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        <ul
          ref={popup}
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          hidden={!list.open}
          onMouseDown={(event) => event.preventDefault()}
          className={`absolute inset-x-0 z-20 max-h-80 overflow-y-auto overscroll-contain rounded-lg border border-line bg-card p-1.5 shadow-lg shadow-brand-deep/15 ${above ? "bottom-full mb-1.5" : "top-full mt-1.5"}`}
        >
          {options.map(([v, text], i) => (
            <li
              key={v}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === index}
              onMouseMove={() => list.active !== i && setList({ open: true, active: i })}
              onClick={() => choose(i)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 ${i === list.active ? "bg-brand-soft" : ""} ${i === index ? "font-semibold text-brand" : ""}`}
            >
              {text}
              {i === index && <Check className="size-5 shrink-0" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
