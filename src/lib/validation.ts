import { z } from "zod";

export const createPlanSchema = z.object({
  cityId: z.string().min(1).max(32).default("hyd"),
  outingScope: z.enum(["local", "day_trip"]),
  originLocalityId: z.string().max(64).nullable().optional(),
  originLabel: z.string().trim().min(2, "Choose a starting area or landmark").max(120),
  outingStart: z.string().datetime({ offset: true }).optional(),
  durationMinutes: z.number().int().min(60).max(2880),
  groupSize: z.number().int().min(1).max(20),
  travelMode: z
    .enum(["cab_auto", "metro_bus", "two_wheeler", "walking", "any"])
    .default("any"),
  maxTravelMinutes: z.number().int().min(10).max(480).default(45),
  budgetMode: z.enum(["per_person", "group_total"]).default("per_person"),
  budgetAmountPaise: z.number().int().min(0).max(10_000_000),
  transportIncluded: z.boolean().default(false),
  brokeMode: z.boolean().default(false),
  includeUnconfirmedPrices: z.boolean().default(false),
  hostInterests: z.array(z.string().min(1).max(64)).max(5).optional(),
  hostMood: z.string().max(32).nullable().optional(),
  hostLabel: z.string().trim().min(1).max(40).optional(),
});

export const updatePlanSchema = z.object({
  durationMinutes: z.number().int().min(60).max(2880).optional(),
  groupSize: z.number().int().min(1).max(20).optional(),
  maxTravelMinutes: z.number().int().min(10).max(480).optional(),
  budgetMode: z.enum(["per_person", "group_total"]).optional(),
  budgetAmountPaise: z.number().int().min(0).max(10_000_000).optional(),
  transportIncluded: z.boolean().optional(),
  brokeMode: z.boolean().optional(),
  includeUnconfirmedPrices: z.boolean().optional(),
  outingStart: z.string().datetime({ offset: true }).optional(),
});

export const joinParticipantSchema = z.object({
  displayLabel: z.string().trim().min(1, "Add a nickname").max(40),
  mood: z.string().max(32).nullable().optional(),
  interestTagIds: z.array(z.string().min(1).max(64)).max(5),
  mustHaveTagIds: z.array(z.string().min(1).max(64)).max(3).optional().default([]),
  avoidTagIds: z.array(z.string().min(1).max(64)).max(4).optional().default([]),
  optionalHintText: z.string().trim().max(120).nullable().optional(),
});

export const feedbackSchema = z.object({
  activityId: z.string().min(1).max(64),
  participantId: z.string().max(64).nullable().optional(),
  value: z.enum(["like", "pass", "not_for_us"]),
  reasonCode: z.string().max(64).nullable().optional(),
});

export const reportSchema = z.object({
  activityId: z.string().min(1).max(64),
  fieldName: z.enum(["price", "hours", "closed", "age_rule", "link", "other"]),
  note: z.string().trim().max(300).nullable().optional(),
});
