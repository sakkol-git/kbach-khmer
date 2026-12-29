"use client";

import { useState, type FormEvent } from "react";
import {
  CARD,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  INPUT_MONO,
  SELECT,
  STATUS_ERROR,
  STATUS_SUCCESS,
  badgeClass,
  buttonClass,
  cx,
} from "../../../components/ui";
import { LoadingState, RefreshControl, ServiceError } from "../../../components/workflow/parts";
import { useStudio } from "../../../components/workflow/StudioGate";
import {
  STUDIO_ROLES,
  isApiError,
  studioApi,
  type StudioMember,
  type StudioRole,
} from "../../../lib/api/client";
import { ROLE_NAMES } from "../../../lib/workflow/studio";
import { useResource } from "../../../lib/workflow/useApi";

const ROLE_HELP: Record<StudioRole, string> = {
  DESIGNER: "Create and submit their own artwork.",
  REVIEWER: "Review other designers’ submissions.",
  CULTURAL_REVIEWER: "Record cultural decisions on other designers’ artwork.",
  PUBLISHER: "Release culturally approved revisions to the catalog.",
  ADMIN: "Add members, change roles and disable access.",
};

function MembershipForm({
  existing,
  members,
  onCancel,
  onSaved,
}: {
  readonly existing: StudioMember | null;
  readonly members: readonly StudioMember[];
  readonly onCancel: () => void;
  readonly onSaved: (member: StudioMember) => void;
}) {
  const { identities } = useStudio();
  const available = identities.filter((identity) => !members.some((m) => m.id === identity.id));
  const [id, setId] = useState(existing?.id ?? "");
  const [name, setName] = useState(existing?.displayName ?? "");
  const [roles, setRoles] = useState<readonly StudioRole[]>(existing?.roles ?? []);
  const [active, setActive] = useState(existing?.active ?? true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!existing && members.some((m) => m.id === id.toLowerCase())) {
      setError("This identity already has a membership. Edit it in the team list.");
      return;
    }
    if (!name.trim() || !roles.length) {
      setError("Enter a display name and choose at least one role.");
      return;
    }
    setError("");
    setPending(true);
    try {
      const saved = await studioApi.saveMember({ id, displayName: name.trim(), active, roles });
      onSaved(saved);
    } catch (failure) {
      setError(
        isApiError(failure)
          ? (Object.values(failure.fieldErrors)[0] ?? failure.message)
          : "Could not update membership.",
      );
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className={cx(CARD, "max-w-sm p-5 sm:p-6")}>
      <fieldset className="grid min-w-0 gap-5" disabled={pending}>
        <legend className="pb-5 text-subheading font-semibold">
          {existing ? "Edit member" : "Add member"}
        </legend>
        {!existing && available.length > 0 && (
          <label className={FIELD}>
            <span className={FIELD_LABEL}>Simulator identity</span>
            <select
              className={SELECT}
              value={available.find((identity) => identity.id === id)?.id ?? ""}
              onChange={(e) => {
                const chosen = available.find((identity) => identity.id === e.target.value);
                setId(chosen?.id ?? "");
                setName(chosen?.displayName ?? "");
              }}
            >
              <option value="">Enter a UUID manually</option>
              {available.map((identity) => (
                <option key={identity.id} value={identity.id}>
                  {identity.displayName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={FIELD}>
          <span className={FIELD_LABEL}>MEAKEA user ID</span>
          <input
            className={INPUT_MONO}
            required
            autoFocus={!existing && !available.length}
            value={id}
            onChange={(e) => setId(e.target.value.trim())}
            readOnly={!!existing}
            pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
            placeholder="00000000-0000-0000-0000-000000000000"
          />
          {!existing && (
            <span className={FIELD_HELP}>
              Use a test UUID. Sign-in is limited to the simulator’s listed accounts.
            </span>
          )}
        </label>
        <label className={FIELD}>
          <span className={FIELD_LABEL}>Display name</span>
          <input
            className={INPUT}
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2">
          <legend className={cx(FIELD_LABEL, "pb-2")}>Assigned roles · choose at least one</legend>
          {STUDIO_ROLES.map((role) => (
            <label
              key={role}
              className="flex cursor-pointer items-start gap-3 rounded-control border border-border p-3 has-checked:border-action has-checked:bg-fill"
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-action"
                checked={roles.includes(role)}
                onChange={(event) =>
                  setRoles(
                    event.target.checked ? [...roles, role] : roles.filter((r) => r !== role),
                  )
                }
              />
              <span className="grid gap-1 text-small">
                <strong>{ROLE_NAMES[role]}</strong>
                <span className={FIELD_HELP}>{ROLE_HELP[role]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="flex cursor-pointer items-center gap-3 text-small">
          <input
            type="checkbox"
            className="size-4 accent-action"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          <strong>Active membership</strong>
        </label>
        {!active && (
          <p className="text-small text-warning-text">
            Saving will block this person’s Studio access while preserving their history.
          </p>
        )}
        {error && (
          <p role="alert" className={STATUS_ERROR}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={buttonClass("primary")}>
            {pending ? "Saving…" : existing ? "Save changes" : "Add member"}
          </button>
          <button type="button" onClick={onCancel} className={buttonClass("secondary")}>
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export function TeamMembers() {
  const { member } = useStudio();
  const list = useResource("studio-members", studioApi.members);
  const [editor, setEditor] = useState<StudioMember | "new" | null>(null);
  const [message, setMessage] = useState("");

  if (list.status === "loading") return <LoadingState label="Loading memberships…" />;
  if (list.status === "error")
    return <ServiceError error={list.error} onRetry={list.refresh} what="the team" />;

  function edit(value: StudioMember | "new") {
    setMessage("");
    setEditor(value);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-heading">Team access</h1>
          <p className="text-fg-muted">
            Manage who can use Studio. The public catalog stays open to everyone.
          </p>
        </div>
        {!editor && (
          <button type="button" onClick={() => edit("new")} className={buttonClass("primary")}>
            Add member
          </button>
        )}
      </header>
      {editor ? (
        <MembershipForm
          existing={editor === "new" ? null : editor}
          members={list.data}
          onCancel={() => setEditor(null)}
          onSaved={(saved) => {
            setEditor(null);
            setMessage(`Membership saved for ${saved.displayName}.`);
            list.refresh();
          }}
        />
      ) : (
        <>
          <RefreshControl
            refreshing={list.refreshing}
            refreshError={list.refreshError}
            onRefresh={list.refresh}
          />
          {message && (
            <p role="status" className={STATUS_SUCCESS}>
              {message}
            </p>
          )}
          <ul className={cx(CARD, "divide-y divide-border-subtle")}>
            {list.data.map((person) => (
              <li
                key={person.id}
                className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-5 sm:p-5"
              >
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="wrap-anywhere">{person.displayName}</strong>
                    <span className={badgeClass(person.active ? "success" : "warning")}>
                      {person.active ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <span className="font-mono text-caption wrap-anywhere text-fg-muted">
                    {person.id}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {person.roles.map((role) => (
                    <span key={role} className={badgeClass()}>
                      {ROLE_NAMES[role]}
                    </span>
                  ))}
                </div>
                {member?.id === person.id ? (
                  <span className="text-small text-fg-muted">You</span>
                ) : (
                  <button
                    type="button"
                    className={buttonClass("secondary", "compact", "w-fit")}
                    onClick={() => edit(person)}
                    aria-label={`Edit ${person.displayName}`}
                  >
                    Edit
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
