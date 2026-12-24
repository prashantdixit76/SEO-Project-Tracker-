"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { formatIST, formatDateOnly } from "@/lib/util";
import { Modal, Empty } from "./ui";
import PasswordField from "./PasswordField";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ExternalIcon,
  CopyIcon,
  SheetIcon,
  InfoIcon,
  KeyIcon,
  EyeIcon,
  EyeOffIcon,
  GlobeIcon,
  MapPinIcon,
  UserIcon,
  CalendarIcon,
  CheckIcon,
  AlertIcon,
} from "./icons";

async function copyText(text, showToast, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    showToast("Copy failed. Please copy it manually.");
  }
}

function FormError({ error }) {
  if (!error) return null;
  return (
    <div className="error-box" role="alert">
      <AlertIcon size={17} />
      <span>{error}</span>
    </div>
  );
}

function Actions({ busy, label, onCancel }) {
  return (
    <div className="form-actions">
      <button className="btn btn-ghost" type="button" onClick={onCancel}>
        Cancel
      </button>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? (
          "Saving…"
        ) : (
          <>
            <CheckIcon size={16} strokeWidth={2.6} />
            {label}
          </>
        )}
      </button>
    </div>
  );
}

/* ================================================================== */
/* Project Sheets & Links                                              */
/* ================================================================== */

function LinkForm({ projectId, link, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    title: link?.title || "",
    url: link?.url || "",
    purpose: link?.purpose || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (link) await api(`/api/links/${link.id}`, { method: "PUT", body: form });
      else await api(`/api/projects/${projectId}/links`, { method: "POST", body: form });
      showToast(link ? "Link updated successfully" : "Link added successfully");
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <FormError error={error} />
      <label className="field">
        <span>
          Title <span className="req">*</span>
        </span>
        <input
          type="text"
          value={form.title}
          onChange={set("title")}
          placeholder="e.g. Keyword Ranking Sheet"
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span>
          Link (URL) <span className="req">*</span>
        </span>
        <input
          type="url"
          value={form.url}
          onChange={set("url")}
          placeholder="https://docs.google.com/spreadsheets/…"
          required
        />
      </label>
      <label className="field">
        <span>What is this link for?</span>
        <textarea
          value={form.purpose}
          onChange={set("purpose")}
          placeholder="e.g. Weekly ranking tracker — update every Monday"
        />
      </label>
      <Actions busy={busy} label={link ? "Save changes" : "Add link"} onCancel={onCancel} />
    </form>
  );
}

export function SheetsAndLinks({ projectId, links, reload, showToast }) {
  const [modal, setModal] = useState(null); // {type:'add'} | {type:'edit', link}

  async function deleteLink(link) {
    if (!confirm(`Delete the link "${link.title}"?`)) return;
    try {
      await api(`/api/links/${link.id}`, { method: "DELETE" });
      showToast("Link deleted successfully");
      reload();
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="card">
      <div className="card-head">
        <div className="head-text">
          <h2>
            <SheetIcon size={19} className="head-icon" />
            Project Sheets &amp; Links
            <span className="count-chip">{links.length}</span>
          </h2>
          <p>All your work sheets and important links for this project, in one place.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
          <PlusIcon size={16} strokeWidth={2.4} />
          Add Link
        </button>
      </div>

      {links.length === 0 ? (
        <Empty
          icon={<SheetIcon size={24} />}
          title="No sheets or links yet"
          action={
            <button className="btn btn-primary" onClick={() => setModal({ type: "add" })}>
              <PlusIcon size={16} strokeWidth={2.4} />
              Add your first sheet
            </button>
          }
        >
          Add your ranking sheet, audit sheet, content sheet and other work
          links here, so you can open them directly from this project.
        </Empty>
      ) : (
        <div className="links-grid">
          {links.map((link) => (
            <article className="link-card" key={link.id}>
              <div className="link-card-main">
                <span className="link-icon">
                  <SheetIcon size={19} />
                </span>
                <div className="grow">
                  <a
                    className="link-title"
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.title}
                    <ExternalIcon size={13} />
                  </a>
                  {link.purpose && <p className="link-purpose">{link.purpose}</p>}
                  <p className="link-url truncate">{link.url}</p>
                  <p className="link-added">Added {formatIST(link.created_at)}</p>
                </div>
              </div>
              <div className="link-card-actions">
                <a className="btn btn-sm btn-soft" href={link.url} target="_blank" rel="noreferrer">
                  Open
                  <ExternalIcon size={13} />
                </a>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => copyText(link.url, showToast, "Link copied successfully")}
                >
                  <CopyIcon size={13} />
                  Copy
                </button>
                <span className="spacer" />
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => setModal({ type: "edit", link })}
                >
                  <PencilIcon size={13} />
                  Edit
                </button>
                <button
                  className="btn btn-sm btn-danger-ghost"
                  onClick={() => deleteLink(link)}
                >
                  <TrashIcon size={13} />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal && (
        <Modal
          title={modal.type === "add" ? "Add Sheet / Link" : "Edit Sheet / Link"}
          subtitle="Save the link with a note on what it is for."
          onClose={() => setModal(null)}
        >
          <LinkForm
            projectId={projectId}
            link={modal.link}
            onDone={() => {
              setModal(null);
              reload();
            }}
            onCancel={() => setModal(null)}
            showToast={showToast}
          />
        </Modal>
      )}
    </div>
  );
}

/* ================================================================== */
/* About the Project + IDs & Passwords                                 */
/* ================================================================== */

function AboutForm({ projectId, about, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    about_business: about?.about_business || "",
    notes: about?.notes || "",
    external_info: about?.external_info || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/api/projects/${projectId}/about`, { method: "PUT", body: form });
      showToast("Project information saved successfully");
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <FormError error={error} />
      <label className="field">
        <span>About the Business</span>
        <textarea
          value={form.about_business}
          onChange={set("about_business")}
          placeholder="What the business does, services, target locations, target audience…"
          rows={4}
          autoFocus
        />
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea
          value={form.notes}
          onChange={set("notes")}
          placeholder="Important notes for this project…"
          rows={3}
        />
      </label>
      <label className="field">
        <span>External Information</span>
        <textarea
          value={form.external_info}
          onChange={set("external_info")}
          placeholder="Competitors, references, or any other external information…"
          rows={3}
        />
      </label>
      <Actions busy={busy} label="Save information" onCancel={onCancel} />
    </form>
  );
}

function CredentialForm({ projectId, credential, onDone, onCancel, showToast }) {
  const [form, setForm] = useState({
    label: credential?.label || "",
    login_id: credential?.login_id || "",
    password: credential?.password || "",
    login_url: credential?.login_url || "",
    note: credential?.note || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (credential) {
        await api(`/api/credentials/${credential.id}`, {
          method: "PUT",
          body: { ...form, password_changed: form.password !== (credential.password || "") },
        });
      } else {
        await api(`/api/projects/${projectId}/credentials`, { method: "POST", body: form });
      }
      showToast(credential ? "Credential updated successfully" : "Credential added successfully");
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <FormError error={error} />
      <label className="field">
        <span>
          Label <span className="req">*</span>
        </span>
        <input
          type="text"
          value={form.label}
          onChange={set("label")}
          placeholder="e.g. WordPress Admin, Google Business Profile, Search Console"
          required
          autoFocus
        />
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Login ID / Username</span>
          <input type="text" value={form.login_id} onChange={set("login_id")} placeholder="Username or email" autoComplete="off" />
        </label>
        <PasswordField
          label="Password"
          value={form.password}
          onChange={set("password")}
          placeholder="Password"
          autoComplete="new-password"
          required={false}
        />
      </div>
      <label className="field">
        <span>Login Link (optional)</span>
        <input type="url" value={form.login_url} onChange={set("login_url")} placeholder="https://example.com/wp-admin" />
      </label>
      <label className="field">
        <span>Note (optional)</span>
        <input type="text" value={form.note} onChange={set("note")} placeholder="Any extra detail…" />
      </label>
      <p className="form-hint">
        <KeyIcon size={14} />
        Passwords are stored encrypted and are visible only to you after login.
      </p>
      <Actions busy={busy} label={credential ? "Save changes" : "Add credential"} onCancel={onCancel} />
    </form>
  );
}

function CredentialRow({ credential, onEdit, onDelete, showToast }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="credential-row">
      <span className="link-icon credential-icon">
        <KeyIcon size={17} />
      </span>
      <div className="grow">
        <div className="list-title-row">
          <span className="list-title">{credential.label}</span>
          {credential.login_url && (
            <a href={credential.login_url} target="_blank" rel="noreferrer" className="small">
              Open login
              <ExternalIcon size={11} />
            </a>
          )}
        </div>
        <div className="credential-fields">
          {credential.login_id && (
            <span className="credential-field">
              <span className="credential-label">ID</span>
              <code>{credential.login_id}</code>
              <button
                className="mini-btn"
                onClick={() => copyText(credential.login_id, showToast, "Login ID copied successfully")}
                aria-label="Copy login ID"
                title="Copy login ID"
              >
                <CopyIcon size={13} />
              </button>
            </span>
          )}
          {credential.password && (
            <span className="credential-field">
              <span className="credential-label">Password</span>
              <code>{visible ? credential.password : "••••••••"}</code>
              <button
                className="mini-btn"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? "Hide password" : "Show password"}
                title={visible ? "Hide password" : "Show password"}
              >
                {visible ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
              </button>
              <button
                className="mini-btn"
                onClick={() => copyText(credential.password, showToast, "Password copied successfully")}
                aria-label="Copy password"
                title="Copy password"
              >
                <CopyIcon size={13} />
              </button>
            </span>
          )}
        </div>
        {credential.note && <p className="list-notes">{credential.note}</p>}
      </div>
      <div className="row">
        <button className="btn btn-sm btn-ghost" onClick={onEdit}>
          <PencilIcon size={13} />
          Edit
        </button>
        <button className="btn btn-sm btn-danger-ghost" onClick={onDelete}>
          <TrashIcon size={13} />
          Delete
        </button>
      </div>
    </div>
  );
}

export function AboutProject({ project, about, credentials, reload, showToast }) {
  const [modal, setModal] = useState(null);
  // modal: {type:'about'} | {type:'addCred'} | {type:'editCred', credential}

  async function deleteCredential(credential) {
    if (!confirm(`Delete the credential "${credential.label}"?`)) return;
    try {
      await api(`/api/credentials/${credential.id}`, { method: "DELETE" });
      showToast("Credential deleted successfully");
      reload();
    } catch (err) {
      showToast(err.message);
    }
  }

  const hasAbout = about?.about_business || about?.notes || about?.external_info;

  return (
    <div className="card">
      <div className="card-head">
        <div className="head-text">
          <h2>
            <InfoIcon size={19} className="head-icon" />
            About the Project
          </h2>
          <p>Business details, notes, external information and all login IDs for this project.</p>
        </div>
        <button className="btn" onClick={() => setModal({ type: "about" })}>
          <PencilIcon size={15} />
          {hasAbout ? "Edit information" : "Add information"}
        </button>
      </div>

      <div className="about-meta">
        <div className="about-meta-item">
          <span className="about-meta-label">Project</span>
          <span>{project.name}</span>
        </div>
        {project.client && (
          <div className="about-meta-item">
            <span className="about-meta-label">
              <UserIcon size={13} /> Client / Company
            </span>
            <span>{project.client}</span>
          </div>
        )}
        {project.website && (
          <div className="about-meta-item">
            <span className="about-meta-label">
              <GlobeIcon size={13} /> Website
            </span>
            <a
              href={project.website.startsWith("http") ? project.website : `https://${project.website}`}
              target="_blank"
              rel="noreferrer"
              className="break"
            >
              {project.website}
            </a>
          </div>
        )}
        {project.location && (
          <div className="about-meta-item">
            <span className="about-meta-label">
              <MapPinIcon size={13} /> Location
            </span>
            <span>{project.location}</span>
          </div>
        )}
        {project.assigned_date && (
          <div className="about-meta-item">
            <span className="about-meta-label">
              <CalendarIcon size={13} /> Assigned Date
            </span>
            <span>{formatDateOnly(project.assigned_date)}</span>
          </div>
        )}
      </div>

      {hasAbout ? (
        <div className="about-blocks">
          {about.about_business && (
            <div className="about-block">
              <h3>About the Business</h3>
              <p>{about.about_business}</p>
            </div>
          )}
          {about.notes && (
            <div className="about-block">
              <h3>Notes</h3>
              <p>{about.notes}</p>
            </div>
          )}
          {about.external_info && (
            <div className="about-block">
              <h3>External Information</h3>
              <p>{about.external_info}</p>
            </div>
          )}
        </div>
      ) : (
        <p className="muted small" style={{ marginTop: 4 }}>
          No business information added yet. Click “Add information” to save
          details about this business, notes and external information.
        </p>
      )}

      <div className="credentials-head">
        <h3>
          <KeyIcon size={17} className="head-icon" />
          IDs &amp; Passwords
          <span className="count-chip">{credentials.length}</span>
        </h3>
        <button className="btn btn-primary btn-sm" onClick={() => setModal({ type: "addCred" })}>
          <PlusIcon size={15} strokeWidth={2.4} />
          Add ID / Password
        </button>
      </div>

      {credentials.length === 0 ? (
        <p className="muted small">
          No credentials saved yet. Add WordPress, Google Business Profile,
          Search Console and other login IDs here — you can add as many as you need.
        </p>
      ) : (
        <div className="credentials-list">
          {credentials.map((c) => (
            <CredentialRow
              key={c.id}
              credential={c}
              onEdit={() => setModal({ type: "editCred", credential: c })}
              onDelete={() => deleteCredential(c)}
              showToast={showToast}
            />
          ))}
        </div>
      )}

      {modal?.type === "about" && (
        <Modal
          title="About the Project"
          subtitle="Business details, notes and external information."
          onClose={() => setModal(null)}
        >
          <AboutForm
            projectId={project.id}
            about={about}
            onDone={() => {
              setModal(null);
              reload();
            }}
            onCancel={() => setModal(null)}
            showToast={showToast}
          />
        </Modal>
      )}
      {(modal?.type === "addCred" || modal?.type === "editCred") && (
        <Modal
          title={modal.type === "addCred" ? "Add ID / Password" : "Edit ID / Password"}
          subtitle="Stored encrypted, visible only to you after login."
          onClose={() => setModal(null)}
        >
          <CredentialForm
            projectId={project.id}
            credential={modal.credential}
            onDone={() => {
              setModal(null);
              reload();
            }}
            onCancel={() => setModal(null)}
            showToast={showToast}
          />
        </Modal>
      )}
    </div>
  );
}
