"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input, Select } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { TactileButton } from "@/components/motion/TactileButton";
import { BouncingDots } from "@/components/motion/BouncingDots";
import { BRANCHES, participantSchema, type ParticipantForm as Values } from "@/lib/validation";
import type { Participant, ParticipantInput } from "@/types";

export function toInput(v: Values): ParticipantInput {
  return {
    email: v.email,
    fullName: v.fullName,
    usn: v.usn,
    branch: v.branch,
    year: Number(v.year) as ParticipantInput["year"],
    phone: v.phone,
    ieeeId: v.ieeeId || null,
  };
}

export function toValues(p: Partial<Participant> & { email: string }): Values {
  return {
    email: p.email,
    fullName: p.fullName ?? "",
    usn: p.usn ?? "",
    branch: (p.branch ?? "") as Values["branch"],
    year: (p.year ? String(p.year) : "") as Values["year"],
    phone: p.phone ?? "",
    ieeeId: p.ieeeId ?? "",
  };
}

const DRAFT_KEY = "cis.profile.draft.v1";

function readDraft(email: string): Partial<Values> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Values>;
    return parsed.email?.toLowerCase() === email.toLowerCase() ? parsed : null;
  } catch {
    return null;
  }
}

export function clearProfileDraft() {
  if (typeof window !== "undefined") window.localStorage.removeItem(DRAFT_KEY);
}

/** Zod-validated participant profile form (new registrations + My Pass edits). Auto-saves drafts locally. */
export function ParticipantForm({
  defaults, onSubmit, submitLabel, lockEmail = true, busy = false, useDraft = false,
}: {
  defaults: Values;
  onSubmit: (v: Values) => void | Promise<void>;
  submitLabel: string;
  lockEmail?: boolean;
  busy?: boolean;
  useDraft?: boolean;
}) {
  const initialValues = React.useMemo(() => {
    if (!useDraft) return defaults;
    const draft = readDraft(defaults.email);
    return draft ? { ...defaults, ...draft, email: defaults.email } : defaults;
  }, [defaults, useDraft]);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(participantSchema) as never,
    defaultValues: initialValues,
    mode: "onTouched",
  });

  // Save in-progress typing so closing the drawer mid-form doesn't wipe what they typed.
  React.useEffect(() => {
    if (!useDraft) return;
    const sub = watch((vals) => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(vals));
      } catch {
        // Ignore quota errors.
      }
    });
    return () => sub.unsubscribe();
  }, [useDraft, watch]);

  const handleValid = async (v: Values) => {
    clearProfileDraft();
    await onSubmit(v);
  };

  return (
    <form onSubmit={handleSubmit(handleValid)} noValidate className="space-y-4">
      <div>
        <Label htmlFor="pf-email">Email</Label>
        <Input id="pf-email" type="email" readOnly={lockEmail} className={lockEmail ? "bg-ink/[0.03] font-mono text-ink-soft" : ""} {...register("email")} invalid={!!errors.email} />
        <FieldError message={errors.email?.message} />
      </div>
      <div>
        <Label htmlFor="pf-name">Full name</Label>
        <Input id="pf-name" autoComplete="name" placeholder="As you want it on your pass" {...register("fullName")} invalid={!!errors.fullName} />
        <FieldError message={errors.fullName?.message} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="pf-usn">USN / Roll No</Label>
          <Input id="pf-usn" placeholder="From your ID card" className="font-mono uppercase placeholder:font-sans placeholder:normal-case" {...register("usn")} invalid={!!errors.usn} />
          <FieldError message={errors.usn?.message} />
        </div>
        <div>
          <Label htmlFor="pf-phone">Phone</Label>
          <Input id="pf-phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10 digits" className="font-mono placeholder:font-sans" {...register("phone")} invalid={!!errors.phone} />
          <FieldError message={errors.phone?.message} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="pf-branch">Branch</Label>
          <Select id="pf-branch" {...register("branch")} invalid={!!errors.branch}>
            <option value="">Select…</option>
            {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
          <FieldError message={errors.branch?.message} />
        </div>
        <div>
          <Label htmlFor="pf-year">Year</Label>
          <Select id="pf-year" {...register("year")} invalid={!!errors.year}>
            <option value="">Select…</option>
            {["1", "2", "3", "4"].map((y) => <option key={y} value={y}>Year {y}</option>)}
          </Select>
          <FieldError message={errors.year?.message} />
        </div>
      </div>
      <div>
        <Label htmlFor="pf-ieee">IEEE Member ID <span className="font-normal text-ink-muted">(optional)</span></Label>
        <Input id="pf-ieee" inputMode="numeric" placeholder="8 or 9 digits, if you have one" className="font-mono placeholder:font-sans" {...register("ieeeId")} invalid={!!errors.ieeeId} />
        <FieldError message={errors.ieeeId?.message} />
      </div>
      <TactileButton type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? <BouncingDots light label="Saving" /> : submitLabel}
      </TactileButton>
    </form>
  );
}
