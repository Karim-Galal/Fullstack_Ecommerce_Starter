'use client';

import { useRef } from 'react';

/**
 * Accessible tab list shared by admin detail pages. Arrow keys move focus and
 * selection, Home/End jump to the edges, and the direction is respected in RTL.
 */
export function AdminDetailTabs({ tabs, activeTab, onChange, label }) {
  const buttonRefs = useRef([]);

  const selectTab = (index) => {
    const tab = tabs[index];

    if (!tab) return;

    onChange(tab.id);
    buttonRefs.current[index]?.focus();
  };

  const handleKeyDown = (event, index) => {
    const lastIndex = tabs.length - 1;
    const isRtl =
      typeof document !== 'undefined' &&
      document.documentElement.dir === 'rtl';
    let nextIndex = null;

    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = lastIndex;
    } else if (event.key === 'ArrowRight') {
      nextIndex = isRtl
        ? index === 0
          ? lastIndex
          : index - 1
        : index === lastIndex
          ? 0
          : index + 1;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = isRtl
        ? index === lastIndex
          ? 0
          : index + 1
        : index === 0
          ? lastIndex
          : index - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    selectTab(nextIndex);
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1"
    >
      {tabs.map((tab, index) => {
        const isSelected = tab.id === activeTab;

        return (
          <button
            key={tab.id}
            ref={(node) => {
              buttonRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`admin-detail-tab-${tab.id}`}
            aria-selected={isSelected}
            aria-controls={`admin-detail-panel-${tab.id}`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${
              isSelected
                ? 'bg-primary text-primary-on'
                : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs ${
                  isSelected
                    ? 'bg-primary-on/15 text-primary-on'
                    : 'bg-surface-sunken text-text-tertiary'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Tab panel shared by admin detail pages. The outer element keeps a stable
 * role/aria relationship while the inner content is keyed by the active tab so
 * the short entrance transition replays without remounting the page.
 */
export function AdminDetailPanel({ activeTab, children }) {
  return (
    <div
      role="tabpanel"
      id={`admin-detail-panel-${activeTab}`}
      aria-labelledby={`admin-detail-tab-${activeTab}`}
      tabIndex={0}
      className="mt-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div key={activeTab} className="animate-tab-in motion-reduce:animate-none">
        {children}
      </div>
    </div>
  );
}
