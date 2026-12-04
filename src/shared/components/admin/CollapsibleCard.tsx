"use client";

import { useId, useState, useSyncExternalStore, type ReactNode } from "react";

const CHANGE_EVENT = "admin-card-change";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function CollapsibleCard({ title, icon, storageKey, defaultExpanded = false, className = "", collapsedHint, children }: {
  title:            string;
  icon:             ReactNode;
  storageKey:       string;
  defaultExpanded?: boolean;
  className?:       string;
  collapsedHint?:   ReactNode;
  children:         ReactNode;
}) {
  const bodyId                  = useId();
  const [fallback, setFallback] = useState<boolean>();
  const stored                  = useSyncExternalStore<boolean | null>(subscribe, readExpanded, () => null);
  const expanded                = stored ?? defaultExpanded;

  function readExpanded() {
    try {
      const saved = window.localStorage.getItem(storageKey);

      return fallback ?? (saved === null ? defaultExpanded : saved === "true");
    } catch {
      return fallback ?? defaultExpanded;
    }
  }

  function toggle() {
    const next = !expanded;

    try {
      window.localStorage.setItem(storageKey, String(next));
      setFallback(undefined);
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      setFallback(next);
    }
  }

  return (
    <div
      className={className ? `card ${className}` : "card"}
      data-admin-card={storageKey}
      data-expanded={expanded}
      data-restored={stored !== null ? "" : undefined}
    >
      <h3 className="m-0">
        <button
          type="button"
          className="card-header w-100 justify-content-between gap-2 text-start border-0"
          aria-controls={bodyId}
          aria-expanded={expanded}
          onClick={toggle}
        >
          <span className="card-title m-0">{icon}{title}</span>
          <span className="d-flex flex-wrap align-items-center justify-content-end gap-2 ms-auto">
            {collapsedHint ? <span data-when-expanded="false">{collapsedHint}</span> : null}
            <span className="text-secondary small text-nowrap" data-when-expanded="true">
              접기<i className="ti ti-chevron-up ms-1" aria-hidden="true" />
            </span>
            <span className="text-secondary small text-nowrap" data-when-expanded="false">
              펼치기<i className="ti ti-chevron-down ms-1" aria-hidden="true" />
            </span>
          </span>
        </button>
      </h3>
      <div id={bodyId} className="card-body border-top" data-when-expanded="true">
        {children}
      </div>
    </div>
  );
}
