"use client";

import { statusLabel } from "@/lib/util";
import { XIcon, SearchIcon, CheckIcon, FolderIcon } from "./icons";

export function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <XIcon size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span className="dot" />
      {statusLabel(status)}
    </span>
  );
}

export function CategoryBadge({ category }) {
  return <span className="badge badge-category">{category}</span>;
}

export function PriorityBadge({ priority }) {
  if (!priority || priority === "medium") return null;
  return (
    <span className={`badge badge-priority-${priority}`}>
      {priority === "high" ? "High priority" : "Low priority"}
    </span>
  );
}

/**
 * Empty state panel. Usage:
 * <Empty icon={<FolderIcon />} title="No projects yet" action={<button…/>}>
 *   Guidance text…
 * </Empty>
 */
export function Empty({ icon, title, action, children }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon || <FolderIcon size={24} />}</div>
      {title && <h3>{title}</h3>}
      {children && <p>{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading…" }) {
  return (
    <div className="card" style={{ marginBottom: 0 }}>
      <div className="loading">
        <div className="spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  );
}

/** Two-letter initials from a name, e.g. "Sharma Dental" -> "SD". */
export function initials(name) {
  const words = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function toneFor(name) {
  const s = String(name || "");
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return hash % 6;
}

/** Project / user avatar with initials in a soft tinted tile. */
export function Avatar({ name, size = "", className = "" }) {
  return (
    <span
      className={`avatar avatar-tone-${toneFor(name)} ${size ? `avatar-${size}` : ""} ${className}`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function ProgressRow({ pct }) {
  return (
    <div className="progress-row">
      <div
        className="progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: `${pct}%` }} />
      </div>
      <span className="progress-pct">{pct}%</span>
    </div>
  );
}

export function CountPills({ counts }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      <span className="badge badge-pending">
        <span className="dot" /> {counts.pending} Pending
      </span>
      <span className="badge badge-in_progress">
        <span className="dot" /> {counts.in_progress} In Progress
      </span>
      <span className="badge badge-done">
        <span className="dot" /> {counts.done} Done
      </span>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, className = "" }) {
  return (
    <div className={`search-wrap ${className}`}>
      <SearchIcon size={17} />
      <input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        aria-label={placeholder}
      />
    </div>
  );
}

/** Small status indicator shown at the start of a task row. */
export function StatusDot({ status }) {
  return (
    <span className={`status-dot status-dot-${status}`} aria-hidden="true">
      {status === "done" && <CheckIcon size={12} strokeWidth={3.2} />}
    </span>
  );
}

/** e.g. "10:42 AM" in Asia/Kolkata. */
export function formatTimeIST(input) {
  if (!input) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(input));
}
