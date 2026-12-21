// chatup/frontend/src/context/RealtimeContext.tsx
import React, { createContext, useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "./AuthContext";
import { playNotificationChime } from "../utils/sound";
import apiClient from "../api/client";
import { SECURE_WS_URL } from "../config";

export type RealtimeEventType =
    | "NEW_CHAT_MESSAGE"
    | "USER_PRESENCE"
    | "CHAT_TYPING"
    | "CHAT_READ_RECEIPT"
    | "CHAT_MESSAGE_PINNED"
    | "MOM_PUBLISHED"
    | "MOM_SAVED"
    | "MOM_DELETED"
    | "MOM_LOCK_ACQUIRED"
    | "MOM_LOCK_RELEASED"
    | "EVENT_CREATED"
    | "EVENT_UPDATED"
    | "RSVP_UPDATED"
    | "EVENT_DELETED"
    | "CALENDAR_UPDATED"
    | "DUES_GENERATED"
    | "DUES_PAID"
    | "DUES_APPROVAL_NEEDED"
    | "DUES_BATCH_APPROVED"
    | "DUES_BATCH_AMENDED"
    | "DUES_BATCH_CANCELLED"
    | "POLL_CREATED"
    | "POLL_VOTED"
    | "POLL_CLOSED"
    | "POLL_DELETED"
    | "INCOMING_CALL"
    | "CALL_DECLINED"
    | "CALL_ENDED"
    | (string & {});

export interface RealtimeEvent {
    type: RealtimeEventType;
    [key: string]: any;
}

export interface RealtimeContextType {
    totalUnread: number;
    pendingPollsCount: number;
    onlineUserIds: string[];
    refreshUnread: () => void;
    refreshPendingPolls: () => void;
    lastEvent: RealtimeEvent | null;
}

export const RealtimeContext = createContext<RealtimeContextType>({
    totalUnread: 0,
    pendingPollsCount: 0,
    onlineUserIds: [],
    refreshUnread: () => { },
    refreshPendingPolls: () => { },
    lastEvent: null,
});

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    const [totalUnread, setTotalUnread] = useState(0);
    const [pendingPollsCount, setPendingPollsCount] = useState(0);
    const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
    const [lastEvent, setLastEvent] = useState<RealtimeEvent | null>(null);
    const socketRef = useRef<WebSocket | null>(null);
    const pingIntervalRef = useRef<any>(null);
    const reconnectTimeoutRef = useRef<any>(null);
    const isUnmountingRef = useRef(false);

    const updateAppBadge = useCallback((count: number) => {
        if ("setAppBadge" in navigator) {
            if (count > 0) {
                navigator.setAppBadge(count).catch(() => { });
            } else {
                navigator.clearAppBadge().catch(() => { });
            }
        }
    }, []);

    const refreshOnlineUsers = useCallback(async () => {
        if (!user || user.role === "SUPER_ADMIN") {
            setOnlineUserIds([]);
            return;
        }
        try {
            const res = await apiClient.get<{ online_user_ids: string[] }>("/chat/online-users");
            setOnlineUserIds((res.data.online_user_ids || []).map((id) => String(id).toLowerCase()));
        } catch { }
    }, [user]);

    const refreshPendingPolls = useCallback(async () => {
        if (!user || user.role === "SUPER_ADMIN") return;
        try {
            const res = await apiClient.get<{ pending_count: number }>("/polls/pending-count");
            setPendingPollsCount(res.data.pending_count || 0);
        } catch { }
    }, [user]);

    const refreshUnread = useCallback(async () => {
        if (!user) return;
        try {
            const res = await apiClient.get("/chat/rooms");
            const total = res.data.reduce((sum: number, r: any) => sum + (r.unread_count || 0), 0);
            setTotalUnread(total);
            updateAppBadge(total + pendingPollsCount);
        } catch { }
    }, [user, pendingPollsCount, updateAppBadge]);

    useEffect(() => {
        refreshUnread();
        refreshPendingPolls();
        refreshOnlineUsers();
    }, [refreshUnread, refreshPendingPolls, refreshOnlineUsers]);

    const connectSocket = useCallback(() => {
        if (!user || isUnmountingRef.current) return;

        const token = localStorage.getItem("chatup_token");
        if (!token) return;

        if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
        if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);

        const wsUrl = `${SECURE_WS_URL}/api/v1/chat/ws/global/sync?token=${token}`;
        const ws = new WebSocket(wsUrl);
        socketRef.current = ws;

        ws.onopen = () => {
            refreshOnlineUsers();
            pingIntervalRef.current = setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.send("ping");
                }
            }, 20000);
        };

        ws.onmessage = (e) => {
            try {
                const data: RealtimeEvent = JSON.parse(e.data);
                setLastEvent(data);

                if (data.type === "USER_PRESENCE" && Array.isArray(data.online_user_ids)) {
                    setOnlineUserIds(data.online_user_ids.map((id: string) => String(id).toLowerCase()));
                    return;
                }

                if (data.type === "NEW_CHAT_MESSAGE") {
                    const isSender =
                        String(data.sender_id).toLowerCase() === String(user.user_id).toLowerCase();

                    if (!isSender) {
                        playNotificationChime();
                        refreshUnread();
                    }
                }

                if (
                    data.type === "MOM_PUBLISHED" ||
                    data.type === "EVENT_CREATED" ||
                    (data.type === "CALENDAR_UPDATED" && data.action === "CREATED") ||
                    data.type === "DUES_BATCH_APPROVED" ||
                    data.type === "DUES_APPROVAL_NEEDED" ||
                    data.type === "POLL_CREATED" ||
                    data.type === "POLL_CLOSED"
                ) {
                    playNotificationChime();
                    refreshUnread();
                    refreshPendingPolls();
                }

                if (data.type === "POLL_VOTED" || data.type === "POLL_DELETED") {
                    refreshPendingPolls();
                }
            } catch { }
        };

        ws.onclose = (event) => {
            if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
            if (event.code === 1008) {
                localStorage.removeItem("chatup_token");
                localStorage.removeItem("chatup_user");
                return;
            }
            if (!isUnmountingRef.current) {
                reconnectTimeoutRef.current = setTimeout(() => {
                    connectSocket();
                }, 3000);
            }
        };

        ws.onerror = () => { };
    }, [user, refreshUnread, refreshPendingPolls, refreshOnlineUsers]);

    useEffect(() => {
        isUnmountingRef.current = false;
        connectSocket();

        return () => {
            isUnmountingRef.current = true;
            if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
            if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
            if (socketRef.current) {
                const ws = socketRef.current;
                socketRef.current = null;
                if (ws.readyState === WebSocket.OPEN) {
                    ws.close();
                } else if (ws.readyState === WebSocket.CONNECTING) {
                    ws.onopen = () => ws.close();
                }
            }
        };
    }, [connectSocket]);

    return (
        <RealtimeContext.Provider
            value={{
                totalUnread,
                pendingPollsCount,
                onlineUserIds,
                refreshUnread,
                refreshPendingPolls,
                lastEvent,
            }}
        >
            {children}
        </RealtimeContext.Provider>
    );
};