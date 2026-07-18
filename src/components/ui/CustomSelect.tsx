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
}

interface OptionItem {
  value: string;
  label: string;
}

interface DropdownPos {
  top: number;
}

export default function CustomSelect({ value, onChange, children, className = "", buttonClassName = "", placeholder }: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const [dropdownTop, setDropdownTop] = useState(0);
  const [flipUp, setFlipUp] = useState(false);

  const flatOptions: OptionItem[] = [];
  const groups: { label?: string; options: OptionItem[] }[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === "optgroup") {
      const groupLabel = child.props.label;
      const opts: OptionItem[] = [];
      React.Children.forEach(child.props.children, (opt: any) => {
        if (React.isValidElement(opt) && opt.type === "option") {
          opts.push({ value: opt.props.value, label: opt.props.children as string });
          flatOptions.push({ value: opt.props.value, label: opt.props.children as string });
        }
      });
      groups.push({ label: groupLabel, options: opts });
    } else if (child.type === "option") {
      const item = { value: child.props.value, label: child.props.children as string };
      flatOptions.push(item);
      groups.push({ options: [item] });
    }
  });

  const selected = flatOptions.find((o) => o.value === value);
  const displayLabel = selected?.label || placeholder || "Pilih...";

  const close = useCallback(() => {
    setOpen(false);
    setFocusedIdx(-1);
  }, []);

  const updatePos = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < 260 && spaceAbove > spaceBelow) {
        setFlipUp(true);
        setDropdownTop(rect.top - 4);
      } else {
        setFlipUp(false);
        setDropdownTop(rect.bottom + 4);
      }
    }
  }, []);

  const handleToggle = useCallback(() => {
    if (!open) updatePos();
    setOpen((prev) => !prev);
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const handle = () => updatePos();
    window.addEventListener("scroll", handle, true);
    window.addEventListener("resize", handle);
    return () => {
      window.removeEventListener("scroll", handle, true);
      window.removeEventListener("resize", handle);
    };
  }, [open, updatePos]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!open) return;
      if (ref.current && !ref.current.contains(e.target as Node) &&
          listRef.current && !listRef.current.contains(e.target as Node)) {
        close();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, close]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        updatePos();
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

  return (
    <>
      <style>{`@keyframes cdIn{from{opacity:0;transform:scale(0.92)}to{opacity:1;transform:scale(1)}}`}</style>
      <div ref={ref} className={`relative w-full ${className}`} onKeyDown={handleKeyDown} tabIndex={0}>
        <div
          ref={buttonRef}
          onClick={handleToggle}
          className={`flex items-center justify-between cursor-pointer select-none w-full ${
            buttonClassName || "text-xs rounded-2xl bg-white border border-slate-250 p-3 pr-8 text-slate-800 font-medium"
          }`}
        >
          <span className={selected ? "text-slate-800" : "text-slate-400"}>{displayLabel}</span>
          <ChevronDown className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </div>

      {open && createPortal(
        <>
          <div className="fixed inset-0 z-40 backdrop-blur-sm bg-black/10" onClick={close} />
          <div
            style={{
              position: "fixed",
              top: dropdownTop,
              left: "50%",
              transform: flipUp ? "translate(-50%, -100%)" : "translateX(-50%)",
              zIndex: 50,
            }}
          >
            <div
              ref={listRef}
              className="bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-60 overflow-y-auto"
              style={{ animation: "cdIn 0.2s ease-out", width: "min(calc(100vw - 32px), 400px)" }}
            >
              {groups.map((group, gi) => (
                <React.Fragment key={gi}>
                  {group.label && (
                    <div className="px-3 pt-2 pb-1 text-[9px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                      {group.label}
                    </div>
                  )}
                  {group.options.map((opt) => {
                    const fi = flatOptions.indexOf(opt);
                    return (
                      <div
                        key={opt.value}
                        data-opt-item
                        onClick={() => {
                          onChange(opt.value);
                          close();
                        }}
                        onMouseEnter={() => setFocusedIdx(fi)}
                        className={`px-3 py-2.5 text-xs cursor-pointer whitespace-nowrap transition-colors hover:bg-emerald-50 ${
                          fi === focusedIdx ? "bg-emerald-50" : ""
                        } ${
                          opt.value === value ? "text-emerald-800 font-bold bg-emerald-50/50" : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  );
}
