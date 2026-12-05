"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { canRecordPayments, isStaff } from "@/lib/utils/roles";

function roundMoney(n: number) {
  return Math.round(n * 100) / 100;
}

export async function ensureClientSavingsAccount(
  clientId: string,
  openedBy?: string | null,
  preferredType: "voluntary" | "susu" | "loan_linked" = "loan_linked"
): Promise<{ id: string; account_number: string } | null> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("mc_savings_accounts")
    .select("id, account_number")
    .eq("client_id", clientId)
    .maybeSingle();

  if (existing) return existing;

  const accountNumber = `HC-SAV-${clientId.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
  const { data: created, error } = await supabase
    .from("mc_savings_accounts")
    .insert({
      client_id: clientId,
      account_number: accountNumber,
      account_type: preferredType,
      available_balance: 0,
      locked_deposit_balance: 0,
      status: "active",
      opened_by: openedBy || null,
    })
    .select("id, account_number")
    .single();

  if (error) {
    console.warn("[ensureClientSavingsAccount]", error.message);
    return null;
  }

  return created;
}

export async function openStandaloneSavingsAccount(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const clientId = String(formData.get("client_id") || "").trim();
  const accountType = String(formData.get("account_type") || "voluntary") as
    | "voluntary"
    | "susu";
  const initialDeposit = roundMoney(Number(formData.get("initial_deposit") || 0));
  const paymentMethod = String(formData.get("payment_method") || "cash");
  const notes = String(formData.get("notes") || "").trim();

  if (!clientId) {
    return { success: false, message: "Please select a client." };
  }
  if (initialDeposit < 0) {
    return { success: false, message: "Initial deposit cannot be negative." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!isStaff(profile?.role)) {
      return { success: false, message: "Only staff can open savings accounts." };
    }

    const { data: existing } = await supabase
      .from("mc_savings_accounts")
      .select("id, account_number, available_balance")
      .eq("client_id", clientId)
      .maybeSingle();

    if (existing) {
      return {
        success: false,
        message: `Client already has savings account ${existing.account_number}. Use Deposit instead.`,
      };
    }

    const acc = await ensureClientSavingsAccount(
      clientId,
      user.id,
      accountType === "susu" ? "susu" : "voluntary"
    );

    if (!acc) {
      return { success: false, message: "Failed to create savings account." };
    }

    if (initialDeposit > 0) {
      await supabase
        .from("mc_savings_accounts")
        .update({
          available_balance: initialDeposit,
          updated_at: new Date().toISOString(),
        })
        .eq("id", acc.id);

      await supabase.from("mc_savings_transactions").insert({
        account_id: acc.id,
        client_id: clientId,
        tx_type: "deposit",
        amount: initialDeposit,
        payment_method: paymentMethod,
        reference: `SAV-OPEN-${acc.account_number.slice(-6)}`,
        notes: notes || "Opening voluntary savings deposit",
        recorded_by: user.id,
      });
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "savings_account_opened",
      entity_type: "mc_savings_account",
      entity_id: acc.id,
      details: { client_id: clientId, account_type: accountType, initial_deposit: initialDeposit },
    });

    revalidatePath("/dashboard/savings");
    revalidatePath(`/dashboard/clients/${clientId}`);
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Savings account ${acc.account_number} opened${
        initialDeposit > 0 ? ` with GHS ${initialDeposit.toFixed(2)} initial deposit` : ""
      }.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to open savings account",
    };
  }
}

export async function recordSavingsTransaction(
  formData: FormData
): Promise<{ success: boolean; message: string }> {
  const accountId = String(formData.get("account_id") || "").trim();
  const txType = String(formData.get("tx_type") || "deposit") as
    | "deposit"
    | "withdrawal";
  const amount = roundMoney(Number(formData.get("amount") || 0));
  const paymentMethod = String(formData.get("payment_method") || "cash");
  const notes = String(formData.get("notes") || "").trim();

  if (!accountId || !Number.isFinite(amount) || amount <= 0) {
    return { success: false, message: "Valid account and positive amount are required." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!canRecordPayments(profile?.role)) {
      return { success: false, message: "Insufficient permissions." };
    }

    const { data: acc } = await supabase
      .from("mc_savings_accounts")
      .select("*")
      .eq("id", accountId)
      .single();

    if (!acc) return { success: false, message: "Savings account not found." };
    if (acc.status !== "active") {
      return { success: false, message: "Savings account is not active." };
    }

    const currentAvail = Number(acc.available_balance || 0);
    if (txType === "withdrawal" && amount > currentAvail) {
      return {
        success: false,
        message: `Insufficient withdrawable savings balance (Available: GHS ${currentAvail.toFixed(
          2
        )}). Held 10% loan collateral deposits cannot be withdrawn directly.`,
      };
    }

    const nextAvail =
      txType === "deposit"
        ? roundMoney(currentAvail + amount)
        : roundMoney(currentAvail - amount);

    await supabase
      .from("mc_savings_accounts")
      .update({
        available_balance: nextAvail,
        updated_at: new Date().toISOString(),
      })
      .eq("id", acc.id);

    const ref = `${txType === "deposit" ? "SAVDEP" : "SAVWDR"}-${Date.now()
      .toString()
      .slice(-6)}`;

    await supabase.from("mc_savings_transactions").insert({
      account_id: acc.id,
      client_id: acc.client_id,
      tx_type: txType,
      amount,
      payment_method: paymentMethod,
      reference: ref,
      notes:
        notes ||
        (txType === "deposit"
          ? "Voluntary / Susu savings deposit"
          : "Savings withdrawal"),
      recorded_by: user.id,
    });

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: txType === "deposit" ? "savings_deposit" : "savings_withdrawal",
      entity_type: "mc_savings_account",
      entity_id: acc.id,
      details: { amount, payment_method: paymentMethod, new_available: nextAvail },
    });

    revalidatePath("/dashboard/savings");
    revalidatePath(`/dashboard/clients/${acc.client_id}`);
    revalidatePath("/dashboard/collections");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `${
        txType === "deposit" ? "Deposited" : "Withdrew"
      } GHS ${amount.toFixed(2)}. New available balance: GHS ${nextAvail.toFixed(2)}.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Savings transaction failed",
    };
  }
}

export async function creditLoanDepositToSavings(
  clientId: string,
  loanId: string,
  depositAmount: number,
  recordedBy: string
): Promise<void> {
  if (depositAmount <= 0) return;
  const supabase = await createClient();
  const acc = await ensureClientSavingsAccount(clientId, recordedBy, "loan_linked");
  if (!acc) return;

  const { data: fullAcc } = await supabase
    .from("mc_savings_accounts")
    .select("locked_deposit_balance")
    .eq("id", acc.id)
    .single();

  const nextLocked = roundMoney(
    Number(fullAcc?.locked_deposit_balance || 0) + depositAmount
  );

  await supabase
    .from("mc_savings_accounts")
    .update({
      locked_deposit_balance: nextLocked,
      updated_at: new Date().toISOString(),
    })
    .eq("id", acc.id);

  await supabase.from("mc_savings_transactions").insert({
    account_id: acc.id,
    client_id: clientId,
    loan_id: loanId,
    tx_type: "collateral_lock",
    amount: depositAmount,
    payment_method: "cash",
    reference: `DEP-${loanId.slice(0, 8).toUpperCase()}`,
    notes: "10% mandatory loan collateral deposit automatically credited & locked",
    recorded_by: recordedBy,
  });
}

export async function settleLoanDepositInSavings(
  clientId: string,
  loanId: string,
  amount: number,
  mode: "collateral_applied" | "collateral_release",
  recordedBy: string
): Promise<void> {
  if (amount <= 0) return;
  const supabase = await createClient();
  const { data: acc } = await supabase
    .from("mc_savings_accounts")
    .select("id, locked_deposit_balance")
    .eq("client_id", clientId)
    .maybeSingle();

  if (!acc) return;

  const nextLocked = Math.max(
    0,
    roundMoney(Number(acc.locked_deposit_balance || 0) - amount)
  );

  await supabase
    .from("mc_savings_accounts")
    .update({
      locked_deposit_balance: nextLocked,
      updated_at: new Date().toISOString(),
    })
    .eq("id", acc.id);

  await supabase.from("mc_savings_transactions").insert({
    account_id: acc.id,
    client_id: clientId,
    loan_id: loanId,
    tx_type: mode,
    amount,
    payment_method: mode === "collateral_applied" ? "deposit_offset" : "cash",
    reference: `${mode === "collateral_applied" ? "DEPOFF" : "DEPREL"}-${loanId
      .slice(0, 8)
      .toUpperCase()}`,
    notes:
      mode === "collateral_applied"
        ? "Held 10% deposit applied toward loan balance"
        : "Held 10% deposit released/refunded upon loan closure",
    recorded_by: recordedBy,
  });
}
