import { z } from "zod";

const ghanaCardRegex = /^GHA-[0-9]{9}-[0-9]$/;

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
    .toUpperCase()
    .regex(
      ghanaCardRegex,
      "Ghana Card must follow GHA-000000000-0 (10 digits after GHA-)"
    ),
  address: z.string().trim().min(3, "Address is required"),
  occupation: z.string().trim().min(2, "Occupation is required"),
  monthly_income: z.coerce.number().min(0, "Monthly income must be 0 or greater").default(0),
  form_fee: z.coerce.number().min(0, "Form fee must be 0 or greater").default(0),
});

export const loanApplicationSchema = z
  .object({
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
      .toUpperCase()
      .regex(ghanaCardRegex, "Guarantor Ghana Card must follow GHA-000000000-0")
      .optional()
      .or(z.literal("")),
    guarantor_relationship: z.string().trim().min(2, "Relationship is required"),
    has_collateral: z.enum(["yes", "no"]).default("no"),
    collateral_is_cash: z.enum(["yes", "no"]).optional().default("yes"),
    collateral_cash_amount: z.coerce.number().min(0).optional().default(0),
    collateral_description: z.string().trim().optional().or(z.literal("")),
    initial_status: z.enum(["submitted", "draft"]).optional().default("submitted"),
  })
  .superRefine((data, ctx) => {
    if (data.has_collateral === "yes") {
      if (data.collateral_is_cash === "yes") {
        if (!data.collateral_cash_amount || data.collateral_cash_amount <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["collateral_cash_amount"],
            message: "Please enter the cash collateral amount (GHS)",
          });
        }
      } else if (!data.collateral_description || data.collateral_description.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["collateral_description"],
          message: "Please describe the collateral brought by the client",
        });
      }
    }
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
