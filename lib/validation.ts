import { z } from "zod";

export const BRANCHES = ["CSE", "AIDS", "CSD", "ISE", "AIML", "ECE", "EEE", "ME", "CIVIL", "Other"] as const;

export const emailSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});

export const participantSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  usn: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,14}$/, "USN / Roll No should be 6–14 letters or digits"),
  branch: z.enum(BRANCHES, { message: "Choose your branch" }),
  year: z.enum(["1", "2", "3", "4"], { message: "Choose your year" }),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/^\+?91[\s-]?/, "").replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number")),
  ieeeId: z
    .string()
    .trim()
    .regex(/^\d{8,9}$/, "IEEE member IDs are 8–9 digits")
    .or(z.literal(""))
    .optional(),
});

export const teammateSchema = z.object({
  fullName: z.string().trim().min(2, "Enter teammate's full name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  usn: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,14}$/, "USN should be 6–14 letters or digits"),
});

export const teamInfoSchema = z.object({
  teamName: z.string().trim().min(2, "Enter a team name").max(60),
  members: z.array(teammateSchema),
});

export type EmailForm = z.infer<typeof emailSchema>;
export type ParticipantForm = z.infer<typeof participantSchema>;
export type TeamInfoForm = z.infer<typeof teamInfoSchema>;
