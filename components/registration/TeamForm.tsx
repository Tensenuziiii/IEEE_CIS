"use client";
import * as React from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { TactileButton } from "@/components/motion/TactileButton";
import { BouncingDots } from "@/components/motion/BouncingDots";
import { teamInfoSchema } from "@/lib/validation";
import type { Participant, TeamInfo, Teammate } from "@/types";

const emptyMember = (): Teammate => ({ fullName: "", email: "", usn: "" });

/** Reusable Team Name + Teammates form with validation and "Save team for future events" checkbox. */
export function TeamForm({
  leader,
  initial,
  minTotal = 2,
  maxTotal = 4,
  submitLabel,
  busy = false,
  showSaveCheckbox = true,
  onSubmit,
}: {
  leader: Pick<Participant, "fullName" | "email" | "usn">;
  initial?: TeamInfo | null;
  minTotal?: number;
  maxTotal?: number;
  submitLabel: string;
  busy?: boolean;
  showSaveCheckbox?: boolean;
  onSubmit: (team: TeamInfo, saveForLater: boolean) => void | Promise<void>;
}) {
  const minOthers = Math.max(1, minTotal - 1);
  const maxOthers = Math.max(minOthers, maxTotal - 1);

  const [teamName, setTeamName] = React.useState(initial?.teamName ?? "");
  const [members, setMembers] = React.useState<Teammate[]>(() => {
    const start = (initial?.members ?? []).slice(0, maxOthers).map((m) => ({ ...m }));
    while (start.length < minOthers) start.push(emptyMember());
    return start;
  });
  const [saveForLater, setSaveForLater] = React.useState(true);
  const [error, setError] = React.useState("");

  const updateMember = (idx: number, field: keyof Teammate, value: string) => {
    setMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const parsed = teamInfoSchema.safeParse({ teamName, members });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your team details.");
      return;
    }
    if (parsed.data.members.length < minOthers) {
      setError(`Add at least ${minOthers} teammate${minOthers === 1 ? "" : "s"} (teams of ${minTotal}–${maxTotal}).`);
      return;
    }
    const emails = [leader.email.toLowerCase(), ...parsed.data.members.map((m) => m.email.toLowerCase())];
    if (new Set(emails).size !== emails.length) {
      setError("Each team member must have a different email address.");
      return;
    }
    onSubmit(parsed.data, saveForLater);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <Label htmlFor="tf-name">Team name</Label>
        <Input id="tf-name" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="e.g. Neural Ninjas" required />
      </div>

      <div className="rounded-2xl bg-cobalt-50/50 px-4 py-3 text-sm ring-1 ring-cobalt/15">
        <p className="flex items-center gap-1.5 font-semibold text-cobalt"><Users className="size-4" /> Member 1 (Team Leader · You)</p>
        <p className="mt-0.5 text-ink">{leader.fullName} · <span className="font-mono text-xs text-ink-soft">{leader.usn}</span></p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">
            Teammates <span className="font-normal text-ink-muted">({members.length + 1} of {minTotal === maxTotal ? maxTotal : `${minTotal}–${maxTotal}`} total)</span>
          </p>
          {members.length < maxOthers && (
            <button
              type="button"
              onClick={() => setMembers((prev) => [...prev, emptyMember()])}
              className="inline-flex items-center gap-1 rounded-full bg-cobalt-50 px-3 py-1 text-xs font-semibold text-cobalt transition-colors hover:bg-cobalt hover:text-white"
            >
              <Plus className="size-3.5" /> Add member
            </button>
          )}
        </div>

        {members.map((m, i) => (
          <div key={i} className="space-y-2.5 rounded-2xl bg-white p-3.5 ring-1 ring-ink/10">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Member {i + 2}</p>
              {members.length > minOthers && (
                <button
                  type="button"
                  onClick={() => setMembers((prev) => prev.filter((_, idx) => idx !== i))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-red-600"
                  aria-label={`Remove member ${i + 2}`}
                >
                  <Trash2 className="size-3.5" /> Remove
                </button>
              )}
            </div>
            <Input
              aria-label={`Member ${i + 2} full name`}
              placeholder="Full name"
              value={m.fullName}
              onChange={(e) => updateMember(i, "fullName", e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                aria-label={`Member ${i + 2} email`}
                type="email"
                placeholder="College email"
                value={m.email}
                onChange={(e) => updateMember(i, "email", e.target.value)}
              />
              <Input
                aria-label={`Member ${i + 2} USN`}
                placeholder="USN / Roll No"
                className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
                value={m.usn}
                onChange={(e) => updateMember(i, "usn", e.target.value)}
              />
            </div>
          </div>
        ))}
      </div>

      {showSaveCheckbox && (
        <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl bg-cobalt-50/40 px-3.5 py-2.5 text-sm text-ink ring-1 ring-ink/5">
          <input
            type="checkbox"
            checked={saveForLater}
            onChange={(e) => setSaveForLater(e.target.checked)}
            className="size-4 accent-cobalt"
          />
          <span>Save this team so I don&apos;t have to re-enter it for future team events</span>
        </label>
      )}

      <FieldError message={error} />

      <TactileButton type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? <BouncingDots light label="Saving" /> : submitLabel}
      </TactileButton>
    </form>
  );
}
