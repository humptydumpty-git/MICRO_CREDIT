"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare, Send, Volume2, X, AlertCircle, HelpCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getSupportMessages,
  markSupportRead,
  sendSupportMessage,
} from "@/lib/actions/support";
import type { SupportMessageRecord } from "@/types/database";

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(660, now);
    osc1.frequency.setValueAtTime(880, now + 0.11);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.36);
  } catch {
    // Browser autoplay policy may block until user interacts
  }
}

export function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessageRecord[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [category, setCategory] = useState<"assistance" | "complaint">("assistance");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const lastMessageIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async (allowSound: boolean) => {
    const res = await getSupportMessages();
    const list = res.messages;
    setIsAdmin(res.isAdmin);
    setCurrentUserId(res.currentUserId);

    if (list.length > 0) {
      const latest = list[list.length - 1];
      if (
        allowSound &&
        lastMessageIdRef.current &&
        latest.id !== lastMessageIdRef.current &&
        latest.sender_id !== res.currentUserId
      ) {
        playNotificationChime();
      }
      lastMessageIdRef.current = latest.id;
    }

    setMessages(list);
  }, []);

  useEffect(() => {
    loadMessages(false);

    // Polling fallback every 5s
    const interval = setInterval(() => {
      loadMessages(true);
    }, 5000);

    // Supabase Realtime listener
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    try {
      const supabase = createClient();
      channel = supabase
        .channel("mc-support-chat")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "support_messages" },
          (payload) => {
            const incoming = payload.new as SupportMessageRecord;
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              if (incoming.sender_id !== currentUserId) {
                playNotificationChime();
              }
              lastMessageIdRef.current = incoming.id;
              return [...prev, incoming];
            });
          }
        )
        .subscribe();
    } catch {
      // Realtime optional if env missing
    }

    return () => {
      clearInterval(interval);
      if (channel) {
        try {
          createClient().removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
  }, [loadMessages, currentUserId]);

  // Threads for Admin view
  const threads = useMemo(() => {
    const map = new Map<
      string,
      { threadUserId: string; staffName: string; unread: number; lastMsg: SupportMessageRecord }
    >();
    for (const m of messages) {
      const existing = map.get(m.thread_user_id);
      const isStaffSender = m.sender_id === m.thread_user_id;
      const staffName = isStaffSender
        ? m.sender_name
        : existing?.staffName || "Staff Member";
      const unreadInc = !m.is_read_by_admin && isStaffSender ? 1 : 0;
      map.set(m.thread_user_id, {
        threadUserId: m.thread_user_id,
        staffName,
        unread: (existing?.unread || 0) + unreadInc,
        lastMsg: m,
      });
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.lastMsg.created_at).getTime() -
        new Date(a.lastMsg.created_at).getTime()
    );
  }, [messages]);

  useEffect(() => {
    if (isAdmin && !selectedThreadId && threads.length > 0) {
      setSelectedThreadId(threads[0].threadUserId);
    }
  }, [isAdmin, selectedThreadId, threads]);

  const activeThreadId = isAdmin ? selectedThreadId : currentUserId;
  const visibleMessages = useMemo(
    () =>
      activeThreadId
        ? messages.filter((m) => m.thread_user_id === activeThreadId)
        : [],
    [messages, activeThreadId]
  );

  const unreadCount = useMemo(() => {
    if (!currentUserId) return 0;
    return messages.filter((m) =>
      isAdmin
        ? !m.is_read_by_admin && m.sender_id !== currentUserId
        : !m.is_read_by_staff && m.sender_id !== currentUserId
    ).length;
  }, [messages, isAdmin, currentUserId]);

  useEffect(() => {
    if (open && activeThreadId) {
      markSupportRead(activeThreadId);
    }
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, activeThreadId, visibleMessages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    const res = await sendSupportMessage({
      message: draft,
      category,
      threadUserId: isAdmin && selectedThreadId ? selectedThreadId : undefined,
    });
    setSending(false);
    if (res.success && res.data) {
      setDraft("");
      setMessages((prev) =>
        prev.some((m) => m.id === res.data!.id) ? prev : [...prev, res.data!]
      );
      lastMessageIdRef.current = res.data.id;
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            playNotificationChime();
            setOpen(true);
          }}
          className="relative inline-flex items-center gap-2 rounded-full bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-xl hover:bg-teal-800 transition min-h-[48px]"
        >
          <MessageSquare className="w-5 h-5" />
          <span className="hidden sm:inline">
            {isAdmin ? "Staff Support Inbox" : "Admin Help / Complaint"}
          </span>
          {unreadCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-[11px] font-bold text-white animate-pulse">
              {unreadCount}
            </span>
          )}
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] sm:w-96 rounded-2xl border border-teal-200 bg-white shadow-2xl flex flex-col overflow-hidden max-h-[80vh]">
          {/* Header */}
          <div className="bg-teal-700 text-white px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" />
                {isAdmin ? "Super Admin Live Desk" : "Support & Complaints"}
              </p>
              <p className="text-[11px] text-teal-100">
                {isAdmin
                  ? "Reply to staff messages & complaints (sound alerts active)"
                  : "Chat directly with Admin / Super Admin"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-teal-800"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Thread switcher for Super Admin / Manager */}
          {isAdmin && threads.length > 0 && (
            <div className="border-b bg-gray-50 px-3 py-2 flex items-center gap-2 overflow-x-auto">
              {threads.map((t) => (
                <button
                  key={t.threadUserId}
                  type="button"
                  onClick={() => setSelectedThreadId(t.threadUserId)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap border ${
                    selectedThreadId === t.threadUserId
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-gray-700 border-gray-300"
                  }`}
                >
                  {t.staffName}
                  {t.unread > 0 ? ` (${t.unread})` : ""}
                </button>
              ))}
            </div>
          )}

          {/* Category selector for staff */}
          {!isAdmin && (
            <div className="border-b bg-gray-50 px-3 py-2 flex gap-2">
              <button
                type="button"
                onClick={() => setCategory("assistance")}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium border ${
                  category === "assistance"
                    ? "bg-teal-50 border-teal-300 text-teal-800"
                    : "bg-white border-gray-200 text-gray-600"
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Ask Assistance
              </button>
              <button
                type="button"
                onClick={() => setCategory("complaint")}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium border ${
                  category === "complaint"
                    ? "bg-red-50 border-red-300 text-red-700"
                    : "bg-white border-gray-200 text-gray-600"
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                Log Complaint
              </button>
            </div>
          )}

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[220px] max-h-80 bg-gray-50/50"
          >
            {visibleMessages.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8">
                {isAdmin
                  ? "No staff messages yet."
                  : "Send a message or log a complaint to reach the Super Admin."}
              </p>
            ) : (
              visibleMessages.map((m) => {
                const mine = m.sender_id === currentUserId;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 text-xs shadow-sm ${
                        mine
                          ? "bg-teal-700 text-white"
                          : "bg-white border border-gray-200 text-gray-800"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5 opacity-80 text-[10px]">
                        <span className="font-semibold">{m.sender_name}</span>
                        {m.category === "complaint" && (
                          <span className="px-1.5 py-0.2 rounded bg-red-500 text-white font-semibold uppercase">
                            Complaint
                          </span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap break-words">{m.message}</p>
                    </div>
                    <span className="text-[10px] text-gray-400 mt-0.5 px-1">
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="border-t p-2.5 bg-white flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                isAdmin && !selectedThreadId
                  ? "Select a staff thread above..."
                  : category === "complaint"
                  ? "Describe your complaint..."
                  : "Type message to Admin..."
              }
              disabled={sending || (isAdmin && !selectedThreadId)}
              className="flex-1 h-10 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim() || (isAdmin && !selectedThreadId)}
              className="h-10 px-3 rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 inline-flex items-center justify-center"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
