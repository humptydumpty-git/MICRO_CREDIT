"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, KeyRound, Trash2 } from "lucide-react";
import {
  removeUserAccount,
  resetStaffPassword,
  toggleUserSuspension,
  updateUserRole,
} from "@/lib/actions/admin";
import { assignUserBranch } from "@/lib/actions/branches";
import { getRoleDefinition } from "@/lib/utils/roles";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";

interface UserProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  phone: string | null;
  branch_id?: string | null;
  is_active?: boolean;
  must_change_password?: boolean;
}

interface BranchOption {
  id: string;
  name: string;
}

export function UserManagementRow({
  profile,
  branches,
  currentUserId,
}: {
  profile: UserProfileRow;
  branches: BranchOption[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [role, setRole] = useState(profile.role);
  const [branchId, setBranchId] = useState(profile.branch_id || "");
  const [showResetBox, setShowResetBox] = useState(false);
  const [tempPassword, setTempPassword] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const isSelf = profile.id === currentUserId;
  const active = profile.is_active !== false;
  const rDef = getRoleDefinition(role);

  const handleSaveRoleBranch = async () => {
    setLoading(true);
    setMsg(null);
    await updateUserRole(profile.id, role);
    await assignUserBranch(profile.id, branchId);
    setMsg("Saved role & branch.");
    setLoading(false);
    router.refresh();
  };

  const handleToggleSuspend = async () => {
    setLoading(true);
    setMsg(null);
    const res = await toggleUserSuspension(
      profile.id,
      active,
      active ? "Suspended by Admin/Super Admin" : undefined
    );
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const res = await resetStaffPassword(profile.id, tempPassword);
    setMsg(res.message);
    setLoading(false);
    if (res.success) {
      setTempPassword("");
      setShowResetBox(false);
      router.refresh();
    }
  };

  const handleRemove = async () => {
    setLoading(true);
    setMsg(null);
    const res = await removeUserAccount(profile.id);
    setMsg(res.message);
    setLoading(false);
    if (res.success) router.refresh();
  };

  return (
    <div className="py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-semibold text-gray-900 truncate">
              {profile.full_name || "Unnamed User"}
            </p>
            {!active && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                SUSPENDED
              </span>
            )}
            {profile.must_change_password && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                Must Change Password
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 truncate">
            {profile.email} {profile.phone ? `• ${profile.phone}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs"
          >
            <option value="">No Branch</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={`h-8 rounded-lg border px-2 text-xs font-medium ${rDef.badgeClass}`}
          >
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="branch_manager">Branch Manager</option>
            <option value="loan_officer">Loan Officer</option>
            <option value="collector">Collector</option>
            <option value="client">Client</option>
          </select>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleSaveRoleBranch}
            disabled={loading}
            className="h-8 px-2.5 text-xs"
          >
            Save
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setShowResetBox((v) => !v);
              setConfirmRemove(false);
            }}
            title="Reset password & force change on next login"
            className="h-8 px-2.5 text-xs gap-1"
          >
            <KeyRound className="w-3.5 h-3.5 text-teal-700" />
            Reset PW
          </Button>

          {!isSelf && (
            <>
              <Button
                type="button"
                size="sm"
                variant={active ? "outline" : "default"}
                onClick={handleToggleSuspend}
                disabled={loading}
                className="h-8 px-2.5 text-xs gap-1"
              >
                {active ? (
                  <>
                    <Ban className="w-3.5 h-3.5 text-amber-700" />
                    Suspend
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Activate
                  </>
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => {
                  setConfirmRemove((v) => !v);
                  setShowResetBox(false);
                }}
                disabled={loading}
                className="h-8 px-2.5 text-xs gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </Button>
            </>
          )}
        </div>
      </div>

      {showResetBox && (
        <form
          onSubmit={handleResetPassword}
          className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 flex flex-wrap items-center gap-2"
        >
          <div className="flex-1 min-w-[200px]">
            <PasswordInput
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
              minLength={6}
              placeholder="Enter forced temporary password (min 6 chars)"
              required
            />
          </div>
          <Button type="submit" size="sm" disabled={loading}>
            Set Forced Password
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowResetBox(false)}
          >
            Cancel
          </Button>
        </form>
      )}

      {confirmRemove && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-red-800">
          <span>
            Permanently remove <strong>{profile.full_name || profile.email}</strong>?
            This deletes their login access.
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={loading}
              onClick={handleRemove}
            >
              Confirm Remove
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConfirmRemove(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {msg && <p className="text-xs font-medium text-teal-800">{msg}</p>}
    </div>
  );
}
