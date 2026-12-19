import { z } from "zod";

export const organizationLegalProfileSchema = z.object({
  legal_form: z.string().min(2).max(120),
  incorporation_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  activity: z.string().min(2).max(500),
  sector: z.string().min(2).max(120),
  employee_count: z.number().int().min(0).max(100_000_000),
  registered_city: z.string().min(2).max(120),
  registered_address: z.object({
    line1: z.string().min(3).max(300),
    postal_code: z.string().max(20).optional(),
    country_code: z.literal("MA"),
  }),
  contact: z.object({ phone: z.string().min(6).max(40), email: z.string().email().max(320) }),
  representative: z.object({
    first_name: z.string().min(2).max(120),
    last_name: z.string().min(2).max(120),
    title: z.string().min(2).max(160),
    email: z.string().email().max(320),
    phone: z.string().min(6).max(40),
    power: z.string().min(2).max(500),
  }),
  declarations: z.object({
    accuracy_confirmed: z.literal(true),
    representation_authorized: z.literal(true),
  }),
  if_number: z.string().min(3).max(40),
  rc_number: z.string().min(3).max(40),
  website: z.string().url().max(500).optional(),
  // Optional company details (client profile step 4), bounded in SQL by validate_client_profile_details_v1.
  library_codes: z.array(z.string().regex(/^[A-Z]{2,12}$/)).max(10).optional(),
  company_details: z.object({
    capital_amount_minor: z.number().int().min(0).max(1_000_000_000_000_000),
    revenue_band: z.enum(["UNDER_500K", "FROM_500K_TO_2M", "FROM_2M_TO_10M", "FROM_10M_TO_50M", "OVER_50M", "NOT_DISCLOSED"]),
    site_count: z.number().int().min(1).max(100_000),
    intervention_regions: z.array(z.string()).max(12),
    certifications: z.array(z.enum(["ISO_9001", "ISO_14001", "ISO_27001", "ISO_45001", "HACCP", "OTHER"])).max(6),
    insurance_civil_liability: z.boolean(),
  }).partial().optional(),
}).passthrough();
export type OrganizationLegalProfile = z.infer<typeof organizationLegalProfileSchema>;
