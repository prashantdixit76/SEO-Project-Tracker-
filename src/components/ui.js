"use client";

import { statusLabel } from "@/lib/util";

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row-between" style={{ marginBottom: 14 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="btn btn-sm" onClick={onClose} aria-label="Band karo">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{statusLabel(status)}</span>;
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

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
