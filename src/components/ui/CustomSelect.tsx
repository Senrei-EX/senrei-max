import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  placeholder?: string;
  modal?: boolean;
}

interface OptionItem {
  value: string;
  label: string;
}

export default function CustomSelect({ value, onChange, children, className = "", buttonClassName = "", placeholder, modal = false }: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [focusedIdx, setFocusedIdx] = useState(-1);

  const flatOptions: OptionItem[] = [];
  const groups: { label?: string; options: OptionItem[] }[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const element = child as React.ReactElement<any>;
    if (element.type === "optgroup") {
      const groupLabel = element.props.label;
      const opts: OptionItem[] = [];
      React.Children.forEach(element.props.children, (opt) => {
        if (React.isValidElement(opt) && opt.type === "option") {
          const optEl = opt as React.ReactElement<any>;
          opts.push({ value: optEl.props.value, label: optEl.props.children as string });
          flatOptions.push({ value: optEl.props.value, label: optEl.props.children as string });
        }
      });
      groups.push({ label: groupLabel, options: opts });
    } else if (element.type === "option") {
      const item = { value: element.props.value, label: element.props.children as string };
      flatOptions.push(item);
      groups.push({ options: [item] });
    }
  });

  const strValue = String(value || "");
  const selected = flatOptions.find((o) => String(o.value) === strValue) ||
                   flatOptions.find((o) => String(o.value).toLowerCase() === strValue.toLowerCase());
  const displayLabel = selected?.label || placeholder || "Pilih...";

  const close = useCallback(() => {
    setOpen(false);
    setFocusedIdx(-1);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) &&
          listRef.current && !listRef.current.contains(e.target as Node)) {
        close();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, close]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
        setFocusedIdx(0);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setFocusedIdx((prev) => Math.min(prev + 1, flatOptions.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setFocusedIdx((prev) => Math.max(prev - 1, 0));
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (focusedIdx >= 0 && focusedIdx < flatOptions.length) {
          onChange(flatOptions[focusedIdx].value);
          close();
        }
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
    }
  };

  useEffect(() => {
    if (open && focusedIdx >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll<HTMLDivElement>("[data-opt-item]");
      if (items[focusedIdx]) {
        items[focusedIdx].scrollIntoView({ block: "nearest" });
      }
    }
  }, [focusedIdx, open]);

  const dropdownEl = (
    <div
      ref={listRef}
      className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-lg overflow-hidden max-h-60 overflow-y-auto"
      style={{
        animation: `${modal ? "cdIn" : "cdFadeIn"} 0.15s ease-out`,
        width: modal ? "min(calc(100vw - 32px), 400px)" : "100%",
        maxWidth: "90vw",
      }}
    >
      {groups.map((group, gi) => (
        <React.Fragment key={gi}>
          {group.label && (
            <div className="px-3 pt-2 pb-1 text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)] font-mono">
              {group.label}
            </div>
          )}
          {group.options.map((opt) => {
            const fi = flatOptions.indexOf(opt);
            const isSelected = String(opt.value) === strValue;
            return (
              <div
                key={opt.value}
                data-opt-item
                onClick={() => { onChange(String(opt.value)); close(); }}
                onMouseEnter={() => setFocusedIdx(fi)}
                className={`px-3 py-2.5 text-xs cursor-pointer whitespace-nowrap transition-colors hover:bg-[var(--accent-light)] ${
                  fi === focusedIdx ? "bg-[var(--accent-light)]" : ""
                } ${
                  isSelected ? "text-[var(--accent)] font-bold bg-[var(--accent-light)]/50" : "text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </div>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <>
      <style>{`
        @keyframes cdIn{from{opacity:0;transform:scale(0.92)}to{opacity:1;transform:scale(1)}}
        @keyframes cdFadeIn{from{opacity:0}to{opacity:1}}
      `}</style>
      <div ref={ref} className={`relative w-full ${className}`} onKeyDown={handleKeyDown} tabIndex={0}>
        <div
          onMouseDown={(e) => { if (open) e.stopPropagation(); }}
          onClick={() => setOpen((prev) => !prev)}
          className={`flex items-center justify-between cursor-pointer select-none w-full ${
            buttonClassName || "text-xs rounded-2xl bg-[var(--card)] border border-slate-250 p-3 pr-8 text-[var(--text-primary)] font-medium"
          }`}
        >
          <span className={selected ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}>{displayLabel}</span>
          <ChevronDown className={`h-4 w-4 text-[var(--text-muted)] shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>

        {open && !modal && (
          <div className="absolute z-50 mt-1 left-0 right-0">
            {dropdownEl}
          </div>
        )}
      </div>

      {open && modal && createPortal(
        <>
          <div className="fixed inset-0 z-40 bg-black/30" onClick={close} />
          <div
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 50,
            }}
          >
            {dropdownEl}
          </div>
        </>,
        document.body
      )}
    </>
  );
}
