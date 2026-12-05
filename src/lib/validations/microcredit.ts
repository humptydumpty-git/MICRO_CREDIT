import { z } from "zod";

export const clientKycSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(3, "Full name is required")
    .refine((val) => val.split(/\s+/).filter(Boolean).length >= 2, {
      message: "Please enter at least two names (e.g. Ama Mensah)",
    }),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{9,15}$/, "Enter a valid phone number (9–15 digits, no spaces)"),
  email: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
  national_id: z
    .string()
    .trim()
    .regex(
      /^[0-9]{6,20}$/,
      "Ghana Card / ID must contain numbers only (no letters, hyphens, or symbols)"
    ),
  address: z.string().trim().min(3, "Address is required"),
  occupation: z.string().trim().min(2, "Occupation is required"),
  monthly_income: z.coerce.number().min(0, "Monthly income must be 0 or greater").default(0),
  form_fee: z.coerce.number().min(0, "Form fee must be 0 or greater").default(0),
});

export const loanApplicationSchema = z.object({
  client_id: z.string().uuid("Please select an eligible client"),
  principal: z.coerce
    .number()
    .min(100, "Minimum loan amount is GHS 100")
    .max(100000, "Maximum loan amount is GHS 100,000"),
  form_fee: z.coerce.number().min(0, "Form fee must be 0 or greater").default(0),
  purpose: z.string().trim().min(3, "Loan purpose is required"),
  guarantor_name: z.string().trim().min(2, "Guarantor name is required"),
  guarantor_phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{9,15}$/, "Enter a valid guarantor phone number"),
  guarantor_national_id: z
    .string()
    .trim()
    .regex(/^[0-9]{6,20}$/, "Guarantor ID must contain numbers only")
    .optional()
    .or(z.literal("")),
  guarantor_relationship: z.string().trim().min(2, "Relationship is required"),
  initial_status: z.enum(["submitted", "draft"]).optional().default("submitted"),
});

export const paymentSchema = z.object({
  loan_id: z.string().uuid("Please select a valid loan"),
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  payment_method: z.enum(["cash", "mobile_money", "bank_transfer"]),
  reference: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
});

export const loanGroupSchema = z.object({
  name: z.string().trim().min(3, "Group name must be at least 3 characters"),
  head_client_id: z.string().uuid("Please select a Group Head"),
  officer_id: z.string().uuid("Please assign a Loan Officer"),
  member_ids: z
    .array(z.string().uuid())
    .min(5, "A group must have at least 5 members")
    .max(7, "A group can have at most 7 members"),
  notes: z.string().trim().optional().or(z.literal("")),
});

export const staffUserSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().min(9, "Valid phone number is required"),
  role: z.enum(["super_admin", "branch_manager", "loan_officer", "collector"]),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
