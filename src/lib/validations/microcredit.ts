import { z } from "zod";

export const clientKycSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  phone: z.string().trim().min(7, "Valid phone number is required"),
  email: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
  national_id: z.string().trim().min(3, "National ID / Ghana Card is required"),
  address: z.string().trim().min(3, "Address is required"),
  occupation: z.string().trim().min(2, "Occupation is required"),
  monthly_income: z.coerce.number().min(0, "Monthly income must be 0 or greater").default(0),
});

export const loanApplicationSchema = z.object({
  client_id: z.string().uuid("Please select a valid client"),
  principal: z.coerce
    .number()
    .min(100, "Minimum loan amount is GHS 100")
    .max(100000, "Maximum loan amount is GHS 100,000"),
  purpose: z.string().trim().min(3, "Loan purpose is required"),
  guarantor_name: z.string().trim().min(2, "Guarantor name is required"),
  guarantor_phone: z.string().trim().min(7, "Guarantor phone is required"),
  guarantor_relationship: z.string().trim().min(2, "Relationship is required"),
});

export const paymentSchema = z.object({
  loan_id: z.string().uuid("Please select a valid loan"),
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  payment_method: z.enum(["cash", "mobile_money", "bank_transfer"]),
  reference: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
});
