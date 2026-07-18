import { z } from "zod";

export const phoneSchema = z
    .string()
    .regex(/^\+91[6-9]\d{9}$/, "Enter a valid Indian mobile number");

export const playerRegistrationSchema = z
    .object({
        firstName: z.string().trim().min(2).max(60),
        lastName: z.string().trim().min(2).max(60),
        dateOfBirth: z.string().date(),
        email: z.string().email().optional().or(z.literal("")),
        shirtSize: z.enum(["S", "M", "L", "XL", "XXL"]).optional(),
        category: z.enum(["batter", "bowler", "all-rounder"]),
        consent: z.literal(true),
    })
    .superRefine(({ dateOfBirth }, context) => {
        const birthDate = new Date(`${dateOfBirth}T00:00:00`);
        const today = new Date();
        const oldestAllowed = new Date(
            today.getFullYear() - 100,
            today.getMonth(),
            today.getDate(),
        );
        const youngestAllowed = new Date(
            today.getFullYear() - 8,
            today.getMonth(),
            today.getDate(),
        );
        if (birthDate > youngestAllowed || birthDate < oldestAllowed) {
            context.addIssue({
                code: "custom",
                message: "Enter a valid date of birth.",
                path: ["dateOfBirth"],
            });
        }
    });

export const documentMetadataSchema = z.object({
    storagePath: z.string().min(8).max(500),
    documentType: z.enum(["residence_proof", "identity_proof"]),
    lastFour: z
        .string()
        .regex(/^\d{4}$/)
        .optional()
        .or(z.literal("")),
});

export const teamCreationSchema = z.object({
    name: z.string().trim().min(3).max(100),
    city: z.string().trim().min(2).max(60),
    contactPerson: z.string().trim().min(2).max(100),
    logoPath: z.string().optional(),
});

export const teamInvitationSchema = z.object({
    playerId: z.string().uuid(),
});

export const teamMemberActionSchema = z.object({
    memberId: z.string().uuid(),
});

export const transferCaptaincySchema = z.object({
    newCaptainPlayerId: z.string().uuid(),
});
