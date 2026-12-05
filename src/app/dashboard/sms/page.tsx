import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/actions/auth";
import { isStaff, normalizeRole } from "@/lib/utils/roles";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { RetrySmsButton, RunRemindersButton } from "@/components/sms/SmsControls";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SmsLogsPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const role = normalizeRole(current.profile?.role);
  if (!isStaff(role)) redirect("/dashboard");

  const supabase = await createClient();
  const { data: logs } = await supabase
    .from("sms_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <>
      <DashboardHeader
        userName={current.profile?.full_name || current.user.email}
        userRole={role}
        active="sms"
      />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              SMS Delivery Logs &amp; Automated Reminders
            </h1>
            <p className="text-sm text-gray-500">
              Automated daily cron runs at 08:00 UTC. You can also dispatch due/overdue
              reminders manually and retry failed alerts.
            </p>
          </div>
          <RunRemindersButton />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Recent SMS Dispatches ({(logs || []).length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!logs || logs.length === 0 ? (
              <p className="text-sm text-gray-500 py-6 text-center">
                No SMS dispatches logged yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="py-2 pr-3 font-medium">Time</th>
                      <th className="py-2 pr-3 font-medium">Recipient</th>
                      <th className="py-2 pr-3 font-medium">Template</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Details</th>
                      <th className="py-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-3 text-xs text-gray-500 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-xs">
                          {log.recipient_phone}
                        </td>
                        <td className="py-2.5 pr-3 capitalize">
                          {log.template_key.replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                              log.status === "sent"
                                ? "bg-green-100 text-green-800"
                                : log.status === "failed"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-gray-500 max-w-xs truncate">
                          {log.error_message || JSON.stringify(log.payload)}
                        </td>
                        <td className="py-2.5">
                          {log.status === "failed" && (
                            <RetrySmsButton logId={log.id} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
