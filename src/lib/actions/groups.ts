"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { calculateLoan } from "@/lib/calculations/loan";
import { loanGroupSchema } from "@/lib/validations/microcredit";
import { canManageGroups } from "@/lib/utils/roles";

export async function getLoanGroups() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("loan_groups")
      .select(
        `
        *,
        head_client:clients!loan_groups_head_client_id_fkey(id, full_name, phone),
        loan_group_members(
          id,
          is_head,
          client_id,
          clients(id, full_name, phone, national_id, kyc_status)
        )
      `
      )
      .order("created_at", { ascending: false });

    if (error) {
      return { data: null, error: error.message };
    }
    return { data: data || [], error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Failed to load groups",
    };
  }
}

export async function createLoanGroup(formData: FormData): Promise<{
  success: boolean;
  message: string;
  groupId?: string;
}> {
  const memberIds = formData
    .getAll("member_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const parsed = loanGroupSchema.safeParse({
    name: formData.get("name"),
    head_client_id: formData.get("head_client_id"),
    officer_id: formData.get("officer_id"),
    member_ids: Array.from(new Set(memberIds)),
    notes: formData.get("notes") || "",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid group details",
    };
  }

  if (!parsed.data.member_ids.includes(parsed.data.head_client_id)) {
    return {
      success: false,
      message: "The Group Head must be one of the 5–7 selected group members.",
    };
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

    if (!canManageGroups(profile?.role)) {
      return { success: false, message: "Insufficient permissions to create groups." };
    }

    const { data: dupGroup } = await supabase
      .from("loan_groups")
      .select("id")
      .ilike("name", parsed.data.name)
      .limit(1);

    if (dupGroup && dupGroup.length > 0) {
      return {
        success: false,
        message: "A loan group with this name already exists.",
      };
    }

    const { data: group, error: groupErr } = await supabase
      .from("loan_groups")
      .insert({
        name: parsed.data.name,
        head_client_id: parsed.data.head_client_id,
        officer_id: parsed.data.officer_id,
        notes: parsed.data.notes || null,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (groupErr || !group) {
      return {
        success: false,
        message: groupErr?.message || "Failed to create loan group",
      };
    }

    const memberRows = parsed.data.member_ids.map((cid) => ({
      group_id: group.id,
      client_id: cid,
      is_head: cid === parsed.data.head_client_id,
    }));

    const { error: memErr } = await supabase
      .from("loan_group_members")
      .insert(memberRows);

    if (memErr) {
      return { success: false, message: memErr.message };
    }

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "loan_group_created",
      entity_type: "loan_group",
      entity_id: group.id,
      details: {
        name: parsed.data.name,
        member_count: parsed.data.member_ids.length,
        head_client_id: parsed.data.head_client_id,
        officer_id: parsed.data.officer_id,
      },
    });

    revalidatePath("/dashboard/groups");
    return {
      success: true,
      message: `Group "${parsed.data.name}" created with ${parsed.data.member_ids.length} members.`,
      groupId: group.id,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to create group",
    };
  }
}

export async function createGroupLoanApplications(
  groupId: string,
  principalPerMember: number,
  purpose: string,
  formFee = 0,
  collateral?: {
    has_collateral: boolean;
    collateral_type: "cash" | "asset" | null;
    collateral_cash_amount: number;
    collateral_description: string | null;
  }
): Promise<{ success: boolean; message: string }> {
  if (!Number.isFinite(principalPerMember) || principalPerMember < 100) {
    return {
      success: false,
      message: "Principal per member must be at least GHS 100.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Authentication required." };

    const { data: group } = await supabase
      .from("loan_groups")
      .select(
        `
        *,
        head_client:clients!loan_groups_head_client_id_fkey(id, full_name, phone, national_id),
        loan_group_members(client_id, clients(id, full_name))
      `
      )
      .eq("id", groupId)
      .single();

    if (!group) return { success: false, message: "Group not found." };

    const members = (group.loan_group_members as any[]) || [];
    if (members.length < 5 || members.length > 7) {
      return {
        success: false,
        message: "Group must have 5 to 7 members before applying for group loans.",
      };
    }

    const memberIds = members.map((m) => m.client_id);

    // Check none of the members have an active loan or open application
    const [{ data: busyApps }, { data: busyLoans }] = await Promise.all([
      supabase
        .from("loan_applications")
        .select("client_id")
        .in("client_id", memberIds)
        .in("status", ["draft", "submitted", "under_review", "approved"]),
      supabase
        .from("loans")
        .select("client_id")
        .in("client_id", memberIds)
        .eq("status", "active"),
    ]);

    if ((busyApps && busyApps.length > 0) || (busyLoans && busyLoans.length > 0)) {
      return {
        success: false,
        message:
          "One or more group members already have an active loan or pending application.",
      };
    }

    const calc = calculateLoan({ principal: principalPerMember, formFee });
    const head = group.head_client as any;

    const appRows = memberIds.map((cid: string) => ({
      client_id: cid,
      group_id: groupId,
      principal: calc.principal,
      interest_rate: calc.interestRatePercent,
      tenure_weeks: calc.tenureWeeks,
      deposit_amount: calc.depositAmount,
      processing_fee: calc.processingFee,
      form_fee: calc.formFee,
      total_repayable: calc.totalRepayable,
      weekly_installment: calc.weeklyInstallment,
      purpose: `[Group: ${group.name}] ${purpose}`,
      guarantor_name: `Group Mutual Guarantee (Head: ${head?.full_name || "Head"})`,
      guarantor_phone: head?.phone || "0000000000",
      guarantor_national_id: head?.national_id || null,
      guarantor_relationship: "Group Joint Liability",
      has_collateral: Boolean(collateral?.has_collateral),
      collateral_type: collateral?.has_collateral ? collateral.collateral_type : null,
      collateral_cash_amount:
        collateral?.has_collateral && collateral.collateral_type === "cash"
          ? collateral.collateral_cash_amount
          : 0,
      collateral_description:
        collateral?.has_collateral && collateral.collateral_type === "asset"
          ? collateral.collateral_description
          : null,
      status: "submitted",
      created_by: user.id,
    }));

    const { error } = await supabase.from("loan_applications").insert(appRows);
    if (error) return { success: false, message: error.message };

    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "group_loans_submitted",
      entity_type: "loan_group",
      entity_id: groupId,
      details: { member_count: memberIds.length, principal_per_member: calc.principal },
    });

    revalidatePath(`/dashboard/groups/${groupId}`);
    revalidatePath("/dashboard/groups");
    revalidatePath("/dashboard/loans");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Submitted ${memberIds.length} mutually guaranteed group loan applications.`,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to submit group loans",
    };
  }
}
