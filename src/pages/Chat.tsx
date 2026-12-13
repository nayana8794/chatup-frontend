// chatup/frontend/src/pages/Chat.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    Container,
    Box,
    Typography,
    Button,
    Paper,
    TextField,
    IconButton,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Chip,
    Divider,
    Stack,
    CircularProgress,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Badge,
    Tooltip,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { ChatUpLogo } from "../components/ChatUpLogo";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SendIcon from "@mui/icons-material/Send";
import TagIcon from "@mui/icons-material/Tag";
import LockIcon from "@mui/icons-material/Lock";
import PersonIcon from "@mui/icons-material/Person";
import PersonAddAltIcon from "@mui/icons-material/PersonAddAlt";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import BlockIcon from "@mui/icons-material/Block";
import ReplyIcon from "@mui/icons-material/Reply";
import CloseIcon from "@mui/icons-material/Close";
import TranslateIcon from "@mui/icons-material/Translate";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/useRealtime";
import apiClient from "../api/client";
import { playNotificationChime } from "../utils/sound";
import { SECURE_WS_URL } from "../config";
import { translateText } from "../utils/translator";

interface ChatRoom {
    id: string;
    name: string;
    room_type: "GENERAL" | "BOARD" | "DIRECT";
    last_message?: string;
    last_message_time?: string;
    unread_count: number;
}

interface ChatMessage {
    id: string;
    room_id: string;
    sender_id?: string;
    sender_name: string;
    sender_role: string;
    content: string;
    created_at: string;
    is_edited?: boolean;
    edited_at?: string | null;
    is_deleted?: boolean;
    reactions?: Record<string, string[]>;
    reply_to_id?: string | null;
    reply_snippet?: string | null;
    translatedText?: string | null;
    isTranslating?: boolean;
    showTranslated?: boolean;
}

interface Member {
    id: string;
    full_name: string;
    role: string;
}

const QUICK_EMOJIS = ["👍", "❤️", "👏", "😂", "🎉", "🔥"];

export const Chat: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const { refreshUnread } = useRealtime();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));

    const isOfficer = [
        "SUPER_ADMIN",
        "DISTRICT_GOVERNOR",
        "PRESIDENT",
        "VICE_PRESIDENT",
        "SECRETARY",
        "VICE_SECRETARY",
        "TREASURER",
    ].includes(user?.role || "");

    const isModerator = [
        "SUPER_ADMIN",
        "PRESIDENT",
        "VICE_PRESIDENT",
    ].includes(user?.role || "");

    const [rooms, setRooms] = useState<ChatRoom[]>([]);
    const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [messageInput, setMessageInput] = useState("");
    const [replyingToMsg, setReplyingToMsg] = useState<ChatMessage | null>(null);

    const [loadingRooms, setLoadingRooms] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);

    const [openUserList, setOpenUserList] = useState(false);
    const [members, setMembers] = useState<Member[]>([]);
    const [showMobileChat, setShowMobileChat] = useState(false);

    // Message Action Sheet states
    const [selectedMsgForAction, setSelectedMsgForAction] = useState<ChatMessage | null>(null);
    const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
    const [editContentInput, setEditContentInput] = useState("");
    const [isSavingEdit, setIsSavingEdit] = useState(false);

    const socketRef = useRef<WebSocket | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const prevMessagesLenRef = useRef(messages.length);
    useEffect(() => {
        if (messages.length > prevMessagesLenRef.current) {
            scrollToBottom();
        }
        prevMessagesLenRef.current = messages.length;
    }, [messages]);

    const markAsRead = useCallback(async (roomId: string) => {
        try {
            await apiClient.post(`/chat/rooms/${roomId}/read`);
            setRooms((prev) =>
                prev.map((r) => (r.id === roomId ? { ...r, unread_count: 0 } : r))
            );
            refreshUnread();
        } catch (err) {
            console.error(err);
        }
    }, [refreshUnread]);

    const fetchRooms = useCallback(async () => {
        try {
            setLoadingRooms(true);
            const res = await apiClient.get("/chat/rooms");
            setRooms(res.data);
            if (res.data.length > 0 && !activeRoom) {
                setActiveRoom(res.data[0]);
                void markAsRead(res.data[0].id);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingRooms(false);
        }
    }, [activeRoom, markAsRead]);

    useEffect(() => {
        const timer = setTimeout(() => {
            void fetchRooms();
        }, 0);
        return () => clearTimeout(timer);
    }, [fetchRooms]);

    useEffect(() => {
        if (!activeRoom) return;

        const timer = setTimeout(async () => {
            try {
                setLoadingMessages(true);
                const res = await apiClient.get(`/chat/rooms/${activeRoom.id}/messages`);
                setMessages(res.data);
                void markAsRead(activeRoom.id);
            } catch (err) {
                console.error(err);
            } finally {
                setLoadingMessages(false);
            }
        }, 0);

        return () => clearTimeout(timer);
    }, [activeRoom, markAsRead]);

    // WebSocket Connection & Real-time Update Handling
    useEffect(() => {
        if (!activeRoom) return;

        const token = localStorage.getItem("chatup_token");
        if (!token) return;

        let ws: WebSocket | null = null;
        let pingInterval: ReturnType<typeof setInterval> | null = null;
        let isCancelled = false;

        const connect = () => {
            if (isCancelled) return;
            const wsUrl = `${SECURE_WS_URL}/api/v1/chat/ws/${activeRoom.id}?token=${token}`;
            ws = new WebSocket(wsUrl);
            socketRef.current = ws;

            ws.onopen = () => {
                pingInterval = setInterval(() => {
                    if (ws && ws.readyState === WebSocket.OPEN) {
                        ws.send(JSON.stringify({ type: "ping" }));
                    }
                }, 20000);
            };

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === "CHAT_MESSAGE_EDITED") {
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === data.id
                                    ? {
                                        ...m,
                                        content: data.content,
                                        is_edited: true,
                                        edited_at: data.edited_at,
                                    }
                                    : m
                            )
                        );
                        return;
                    }

                    if (data.type === "CHAT_MESSAGE_DELETED") {
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === data.id
                                    ? {
                                        ...m,
                                        is_deleted: true,
                                        content: "This message was deleted",
                                        reactions: {},
                                        reply_to_id: null,
                                        reply_snippet: null,
                                    }
                                    : m
                            )
                        );
                        return;
                    }

                    if (data.type === "CHAT_MESSAGE_REACTED") {
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === data.id ? { ...m, reactions: data.reactions } : m
                            )
                        );
                        return;
                    }

                    if (data.type === "NEW_CHAT_MESSAGE" || data.content) {
                        const incomingMessage: ChatMessage = {
                            id: data.id,
                            room_id: data.room_id,
                            sender_id: data.sender_id,
                            sender_name: data.sender_name,
                            sender_role: data.sender_role,
                            content: data.content,
                            created_at: data.created_at,
                            is_edited: data.is_edited || false,
                            edited_at: data.edited_at,
                            is_deleted: data.is_deleted || false,
                            reactions: data.reactions || {},
                            reply_to_id: data.reply_to_id || null,
                            reply_snippet: data.reply_snippet || null,
                        };

                        setMessages((prev) => {
                            if (prev.some((m) => m.id === incomingMessage.id)) return prev;
                            return [...prev, incomingMessage];
                        });

                        const isSender =
                            String(incomingMessage.sender_id).toLowerCase() === String(user?.user_id).toLowerCase();

                        if (!isSender) {
                            playNotificationChime();
                            markAsRead(activeRoom.id);
                        }
                        refreshUnread();
                    }
                } catch (err) {
                    console.error("Chat WS parsing error:", err);
                }
            };

            ws.onclose = () => {
                if (pingInterval) clearInterval(pingInterval);
                if (!isCancelled) {
                    setTimeout(() => {
                        if (!isCancelled) connect();
                    }, 2000);
                }
            };
        };

        connect();

        return () => {
            isCancelled = true;
            if (pingInterval) clearInterval(pingInterval);
            if (ws) ws.close();
        };
    }, [activeRoom, user, refreshUnread, markAsRead]);

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = messageInput.trim();
        if (!text || !activeRoom) return;

        const payloadData: any = {
            content: text,
            reply_to_id: replyingToMsg ? replyingToMsg.id : undefined,
        };

        setMessageInput("");
        setReplyingToMsg(null);

        if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify(payloadData));
        } else {
            try {
                await apiClient.post(`/chat/rooms/${activeRoom.id}/messages`, payloadData);
            } catch (err) {
                console.error("Failed to send message via HTTP fallback", err);
            }
        }
    };

    const handleToggleReaction = async (messageId: string, emoji: string) => {
        setSelectedMsgForAction(null);
        try {
            await apiClient.post(`/chat/messages/${messageId}/react`, { emoji });
        } catch (err) {
            console.error("Failed to react to message", err);
        }
    };

    const handleOpenEditModal = () => {
        if (!selectedMsgForAction) return;
        setEditingMessage(selectedMsgForAction);
        setEditContentInput(selectedMsgForAction.content);
        setSelectedMsgForAction(null);
    };

    const handleSaveEditedMessage = async () => {
        if (!editingMessage || !editContentInput.trim()) return;
        setIsSavingEdit(true);
        try {
            await apiClient.put(`/chat/messages/${editingMessage.id}`, { content: editContentInput.trim() });
            setEditingMessage(null);
            setEditContentInput("");
        } catch (err: any) {
            alert(err.response?.data?.detail || t("chat_edit_failed", "Failed to edit message"));
        } finally {
            setIsSavingEdit(false);
        }
    };

    const handleDeleteMessage = async () => {
        if (!selectedMsgForAction) return;
        const confirmMsg = t("chat_confirm_delete_msg", "Delete this message?");
        if (!window.confirm(confirmMsg)) return;

        const msgId = selectedMsgForAction.id;
        setSelectedMsgForAction(null);
        try {
            await apiClient.delete(`/chat/messages/${msgId}`);
        } catch (err: any) {
            alert(err.response?.data?.detail || t("chat_delete_failed", "Failed to delete message"));
        }
    };

    const handleStartDirectChat = async (targetUserId: string) => {
        try {
            const res = await apiClient.post("/chat/direct", { target_user_id: targetUserId });
            setOpenUserList(false);
            await fetchRooms();
            setActiveRoom(res.data);
            markAsRead(res.data.id);
            if (isMobile) setShowMobileChat(true);
        } catch (err) {
            console.error(err);
        }
    };

    const handleOpenUserList = async () => {
        try {
            const res = await apiClient.get("/members");
            setMembers(res.data.filter((m: Member) => m.id !== user?.user_id));
            setOpenUserList(true);
        } catch (err) {
            console.error(err);
        }
    };

    const selectRoom = (room: ChatRoom) => {
        setActiveRoom(room);
        markAsRead(room.id);
        if (isMobile) {
            setShowMobileChat(true);
        }
    };

    const handleBackToDashboard = () => {
        refreshUnread();
        onBack();
    };

    const getDateSeparatorLabel = (dateStr: string) => {
        const d = new Date(dateStr.endsWith("Z") ? dateStr : dateStr + "Z");
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);

        const isSameDay = (d1: Date, d2: Date) =>
            d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate();

        if (isSameDay(d, today)) {
            return t("chat_date_today", "Today");
        }
        if (isSameDay(d, yesterday)) {
            return t("chat_date_yesterday", "Yesterday");
        }
        return d.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: d.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
        });
    };

    const parseMessageDateKey = (dateStr: string) => {
        const d = new Date(dateStr.endsWith("Z") ? dateStr : dateStr + "Z");
        return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    };

    const currentUserIdStr = String(user?.user_id || "").toLowerCase();

    return (
        <Container maxWidth="xl" sx={{ py: { xs: 1.5, sm: 3 }, px: { xs: 1, sm: 3 } }}>
            {/* Header Bar */}
            <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{
                    justifyContent: "space-between",
                    alignItems: { xs: "stretch", sm: "center" },
                    mb: 2.5,
                }}
            >
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={handleBackToDashboard}
                    variant="outlined"
                    sx={{ fontWeight: "bold", minHeight: 46, borderRadius: 2.5 }}
                >
                    {t("back_to_dashboard")}
                </Button>

                <Typography
                    variant="h5"
                    sx={{
                        fontWeight: 900,
                        textAlign: { xs: "center", sm: "left" },
                        color: "primary.main",
                    }}
                >
                    💬 {t("chat_title")}
                </Typography>

                {isOfficer ? (
                    <Button
                        variant="contained"
                        color="primary"
                        startIcon={<PersonAddAltIcon />}
                        onClick={handleOpenUserList}
                        sx={{ fontWeight: "bold", minHeight: 46, borderRadius: 2.5 }}
                    >
                        {t("start_chat_with")}
                    </Button>
                ) : (
                    <Box sx={{ width: { xs: 0, sm: 160 }, display: { xs: "none", sm: "block" } }} />
                )}
            </Stack>

            <Paper
                elevation={4}
                sx={{
                    height: { xs: "calc(100vh - 170px)", sm: "78vh" },
                    borderRadius: 4,
                    overflow: "hidden",
                    display: "flex",
                    border: "1px solid",
                    borderColor: "divider",
                }}
            >
                {/* ================= LEFT COLUMN: CHANNELS & UNREAD BADGES ================= */}
                {(!isMobile || !showMobileChat) && (
                    <Box
                        sx={{
                            width: { xs: "100%", md: 320 },
                            borderRight: "1px solid",
                            borderColor: "divider",
                            display: "flex",
                            flexDirection: "column",
                            bgcolor: "background.paper",
                        }}
                    >
                        <Box sx={{ p: 2, bgcolor: "grey.100" }}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 900, color: "primary.main", display: "flex", alignItems: "center", gap: 1 }}>
                                <ChatUpLogo size={26} useClubCrest /> Channels & Chats
                            </Typography>
                        </Box>

                        <Divider />

                        {loadingRooms ? (
                            <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                                <CircularProgress size={36} />
                            </Box>
                        ) : (
                            <List sx={{ flex: 1, overflowY: "auto", p: 1.2 }}>
                                {rooms.map((room) => {
                                    const isSelected = activeRoom?.id === room.id;
                                    return (
                                        <ListItemButton
                                            key={room.id}
                                            selected={isSelected}
                                            onClick={() => selectRoom(room)}
                                            sx={{
                                                borderRadius: 3,
                                                mb: 0.8,
                                                py: 1.2,
                                                px: 2,
                                                "&.Mui-selected": { bgcolor: "primary.main", color: "white" },
                                                "&.Mui-selected:hover": { bgcolor: "primary.dark" },
                                            }}
                                        >
                                            <ListItemIcon sx={{ color: isSelected ? "white" : "primary.main", minWidth: 38 }}>
                                                {room.room_type === "GENERAL" ? (
                                                    <TagIcon />
                                                ) : room.room_type === "BOARD" ? (
                                                    <LockIcon />
                                                ) : (
                                                    <PersonIcon />
                                                )}
                                            </ListItemIcon>
                                            <ListItemText
                                                primary={
                                                    <Typography sx={{ fontWeight: isSelected ? 900 : 700, fontSize: "1rem" }}>
                                                        {room.name}
                                                    </Typography>
                                                }
                                                secondary={
                                                    <Typography
                                                        noWrap
                                                        sx={{ color: isSelected ? "grey.200" : "text.secondary", fontSize: "0.82rem", mt: 0.2 }}
                                                    >
                                                        {room.last_message || "No messages yet"}
                                                    </Typography>
                                                }
                                            />
                                            {room.unread_count > 0 && !isSelected && (
                                                <Badge
                                                    badgeContent={room.unread_count}
                                                    color="error"
                                                    sx={{
                                                        "& .MuiBadge-badge": {
                                                            fontWeight: 900,
                                                            fontSize: "0.75rem",
                                                            height: 20,
                                                            minWidth: 20,
                                                        },
                                                    }}
                                                />
                                            )}
                                        </ListItemButton>
                                    );
                                })}
                            </List>
                        )}
                    </Box>
                )}

                {/* ================= RIGHT COLUMN: CONVERSATION AREA ================= */}
                {(!isMobile || showMobileChat) && (
                    <Box
                        sx={{
                            flex: 1,
                            display: "flex",
                            flexDirection: "column",
                            bgcolor: theme.palette.mode === "dark" ? "#121212" : "#F8FAFC",
                            minWidth: 0,
                        }}
                    >
                        {/* Conversation Header */}
                        <Box
                            sx={{
                                px: 2.5,
                                py: 1.8,
                                bgcolor: "background.paper",
                                borderBottom: "1px solid",
                                borderColor: "divider",
                                display: "flex",
                                alignItems: "center",
                                gap: 1.5,
                            }}
                        >
                            {isMobile && (
                                <IconButton onClick={() => setShowMobileChat(false)} color="primary">
                                    <ArrowBackIcon />
                                </IconButton>
                            )}

                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="h6" sx={{ fontWeight: 900, display: "flex", alignItems: "center", gap: 1 }} noWrap>
                                    {activeRoom?.room_type === "GENERAL" ? "📢 " : activeRoom?.room_type === "BOARD" ? "🔒 " : "👤 "}
                                    {activeRoom?.name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
                                    {activeRoom?.room_type === "GENERAL"
                                        ? t("general_chat_desc")
                                        : activeRoom?.room_type === "BOARD"
                                            ? t("board_chat_desc")
                                            : "Direct 1-on-1 Conversation"}
                                </Typography>
                            </Box>
                        </Box>

                        {/* Messages List Area */}
                        <Box
                            sx={{
                                flex: 1,
                                p: { xs: 1.5, sm: 3 },
                                overflowY: "auto",
                                display: "flex",
                                flexDirection: "column",
                                gap: 1,
                            }}
                        >
                            {loadingMessages ? (
                                <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                                    <CircularProgress size={36} />
                                </Box>
                            ) : messages.length === 0 ? (
                                <Box sx={{ textAlign: "center", mt: 6, color: "text.secondary" }}>
                                    <Typography variant="h6" sx={{ fontWeight: "bold" }}>
                                        {t("chat_no_messages_yet", "No messages here yet")}
                                    </Typography>
                                    <Typography variant="body2">{t("chat_send_first_message", "Send the first message to start the conversation!")}</Typography>
                                </Box>
                            ) : (
                                messages.map((msg, index) => {
                                    const isMine =
                                        String(msg.sender_id).toLowerCase() === currentUserIdStr;

                                    const isMsgDeleted = Boolean(msg.is_deleted);
                                    const isSelectedForAction = selectedMsgForAction?.id === msg.id;

                                    const currentDateKey = parseMessageDateKey(msg.created_at);
                                    const prevDateKey =
                                        index > 0 ? parseMessageDateKey(messages[index - 1].created_at) : null;
                                    const showDateSeparator = currentDateKey !== prevDateKey;

                                    const reactionsDict = msg.reactions || {};
                                    const activeReactions = Object.entries(reactionsDict).filter(
                                        ([, uids]) => Array.isArray(uids) && uids.length > 0
                                    );

                                    const msgDate = new Date(
                                        msg.created_at.endsWith("Z") ? msg.created_at : msg.created_at + "Z"
                                    );

                                    return (
                                        <React.Fragment key={msg.id}>
                                            {showDateSeparator && (
                                                <Box sx={{ display: "flex", justifyContent: "center", my: 2 }}>
                                                    <Chip
                                                        label={getDateSeparatorLabel(msg.created_at)}
                                                        size="small"
                                                        sx={{
                                                            bgcolor: theme.palette.mode === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)",
                                                            color: "text.secondary",
                                                            fontWeight: 800,
                                                            fontSize: "0.72rem",
                                                            px: 1.2,
                                                            height: 24,
                                                        }}
                                                    />
                                                </Box>
                                            )}

                                            <Box
                                                sx={{
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    alignItems: isMine ? "flex-end" : "flex-start",
                                                    position: "relative",
                                                    my: 0.5,
                                                }}
                                            >
                                                {!isMine && (
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 0.4, ml: 1 }}>
                                                        <Typography variant="caption" sx={{ fontWeight: 800, color: "text.primary", fontSize: "0.85rem" }}>
                                                            {msg.sender_name}
                                                        </Typography>
                                                        <Chip
                                                            label={msg.sender_role}
                                                            size="small"
                                                            color="primary"
                                                            variant="outlined"
                                                            sx={{ height: 16, fontSize: "0.65rem", fontWeight: "bold" }}
                                                        />
                                                    </Box>
                                                )}

                                                <Box
                                                    sx={{
                                                        position: "relative",
                                                        maxWidth: { xs: "92%", sm: "70%" },
                                                    }}
                                                >
                                                    {/* ================= ABOVE BUBBLE: EMOJI REACTIONS BAR ================= */}
                                                    {isSelectedForAction && !isMsgDeleted && (
                                                        <Paper
                                                            elevation={4}
                                                            sx={{
                                                                position: "absolute",
                                                                top: -46,
                                                                right: isMine ? 0 : "auto",
                                                                left: isMine ? "auto" : 0,
                                                                zIndex: 30,
                                                                bgcolor: "background.paper",
                                                                borderRadius: "24px",
                                                                px: 1.2,
                                                                py: 0.5,
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: 0.6,
                                                                border: "1.5px solid",
                                                                borderColor: "primary.main",
                                                                boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
                                                            }}
                                                        >
                                                            {QUICK_EMOJIS.map((emoji) => (
                                                                <IconButton
                                                                    key={emoji}
                                                                    size="small"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleToggleReaction(msg.id, emoji);
                                                                    }}
                                                                    sx={{
                                                                        fontSize: "1.25rem",
                                                                        p: 0.5,
                                                                        transition: "transform 0.15s",
                                                                        "&:hover": { transform: "scale(1.3)" },
                                                                    }}
                                                                >
                                                                    {emoji}
                                                                </IconButton>
                                                            ))}
                                                            <IconButton
                                                                size="small"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedMsgForAction(null);
                                                                }}
                                                                sx={{ p: 0.4, ml: 0.5, color: "text.secondary" }}
                                                            >
                                                                <CloseIcon fontSize="small" />
                                                            </IconButton>
                                                        </Paper>
                                                    )}

                                                    {/* Message Bubble */}
                                                    <Paper
                                                        elevation={1}
                                                        onClick={() => {
                                                            if (!isMsgDeleted) {
                                                                setSelectedMsgForAction(isSelectedForAction ? null : msg);
                                                            }
                                                        }}
                                                        sx={{
                                                            p: { xs: 1.5, sm: 2 },
                                                            borderRadius: isMine ? "20px 20px 4px 20px" : "20px 20px 20px 4px",
                                                            bgcolor: isMsgDeleted
                                                                ? theme.palette.mode === "dark"
                                                                    ? "rgba(255,255,255,0.05)"
                                                                    : "grey.200"
                                                                : isMine
                                                                    ? "primary.main"
                                                                    : "background.paper",
                                                            color: isMsgDeleted
                                                                ? "text.disabled"
                                                                : isMine
                                                                    ? "white"
                                                                    : "text.primary",
                                                            border: "1.5px solid",
                                                            borderColor: isSelectedForAction
                                                                ? "primary.main"
                                                                : isMsgDeleted || isMine
                                                                    ? "transparent"
                                                                    : "divider",
                                                            cursor: !isMsgDeleted ? "pointer" : "default",
                                                            transition: "all 0.15s ease",
                                                        }}
                                                    >
                                                        {/* Quoted Reply Snippet Preview inside Bubble */}
                                                        {msg.reply_snippet && (
                                                            <Box
                                                                sx={{
                                                                    mb: 1,
                                                                    p: 1,
                                                                    borderRadius: 2,
                                                                    bgcolor: isMine ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.06)",
                                                                    borderLeft: "4px solid",
                                                                    borderLeftColor: isMine ? "#F2A900" : "primary.main",
                                                                }}
                                                            >
                                                                <Typography variant="caption" sx={{ fontWeight: 800, display: "block", color: isMine ? "#F2A900" : "primary.main" }}>
                                                                    Replying to message
                                                                </Typography>
                                                                <Typography variant="body2" noWrap sx={{ opacity: 0.9, fontSize: "0.85rem" }}>
                                                                    {msg.reply_snippet}
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {isMsgDeleted ? (
                                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, fontStyle: "italic" }}>
                                                                <BlockIcon fontSize="small" color="disabled" />
                                                                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
                                                                    {t("chat_message_deleted", "This message was deleted")}
                                                                </Typography>
                                                            </Box>
                                                        ) : (
                                                            <Typography
                                                                variant="body1"
                                                                sx={{
                                                                    fontSize: "1.05rem",
                                                                    lineHeight: 1.5,
                                                                    wordBreak: "break-word",
                                                                    whiteSpace: "pre-wrap",
                                                                }}
                                                            >
                                                                {msg.showTranslated ? msg.translatedText : msg.content}
                                                            </Typography>
                                                        )}

                                                        {/* Translation Icon Button (Active Pressed Effect) */}
                                                        {!isMsgDeleted && (
                                                            <Box sx={{ mt: 0.5, display: "flex", justifyContent: "flex-end" }}>
                                                                <Tooltip title={msg.showTranslated ? t("chat_show_original", "Show original") : t("chat_translate_btn", "Translate")}>
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={async (e) => {
                                                                            e.stopPropagation();
                                                                            if (msg.showTranslated) {
                                                                                setMessages((prev) =>
                                                                                    prev.map((m) => (m.id === msg.id ? { ...m, showTranslated: false } : m))
                                                                                );
                                                                            } else if (msg.translatedText) {
                                                                                setMessages((prev) =>
                                                                                    prev.map((m) => (m.id === msg.id ? { ...m, showTranslated: true } : m))
                                                                                );
                                                                            } else {
                                                                                setMessages((prev) =>
                                                                                    prev.map((m) => (m.id === msg.id ? { ...m, isTranslating: true } : m))
                                                                                );
                                                                                const tText = await translateText(msg.content, i18n.language);

                                                                                if (tText.trim().toLowerCase() === msg.content.trim().toLowerCase()) {
                                                                                    alert(t("chat_already_in_language", "Message is already in this language."));
                                                                                    setMessages((prev) =>
                                                                                        prev.map((m) => (m.id === msg.id ? { ...m, isTranslating: false } : m))
                                                                                    );
                                                                                    return;
                                                                                }

                                                                                setMessages((prev) =>
                                                                                    prev.map((m) =>
                                                                                        m.id === msg.id
                                                                                            ? { ...m, translatedText: tText, showTranslated: true, isTranslating: false }
                                                                                            : m
                                                                                    )
                                                                                );
                                                                            }
                                                                        }}
                                                                        sx={{
                                                                            p: 0.6,
                                                                            borderRadius: 2,
                                                                            bgcolor: msg.showTranslated
                                                                                ? isMine
                                                                                    ? "rgba(255, 255, 255, 0.3)"
                                                                                    : "primary.main"
                                                                                : "transparent",
                                                                            color: msg.showTranslated
                                                                                ? "white"
                                                                                : isMine
                                                                                    ? "rgba(255, 255, 255, 0.85)"
                                                                                    : "primary.main",
                                                                            boxShadow: msg.showTranslated ? 1 : 0,
                                                                            transition: "all 0.15s ease",
                                                                            "&:hover": {
                                                                                bgcolor: msg.showTranslated
                                                                                    ? isMine
                                                                                        ? "rgba(255, 255, 255, 0.4)"
                                                                                        : "primary.dark"
                                                                                    : isMine
                                                                                        ? "rgba(255, 255, 255, 0.2)"
                                                                                        : "action.hover",
                                                                            },
                                                                        }}
                                                                    >
                                                                        {msg.isTranslating ? (
                                                                            <CircularProgress size={14} color="inherit" />
                                                                        ) : (
                                                                            <TranslateIcon sx={{ fontSize: 16 }} />
                                                                        )}
                                                                    </IconButton>
                                                                </Tooltip>
                                                            </Box>
                                                        )}

                                                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 0.8, mt: 0.4 }}>
                                                            {msg.is_edited && !isMsgDeleted && (
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{
                                                                        fontSize: "0.68rem",
                                                                        color: isMine ? "rgba(255,255,255,0.75)" : "text.secondary",
                                                                        fontStyle: "italic",
                                                                    }}
                                                                >
                                                                    ({t("chat_edited_badge", "edited")})
                                                                </Typography>
                                                            )}
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    fontSize: "0.72rem",
                                                                    color: isMine ? "grey.300" : "text.secondary",
                                                                }}
                                                            >
                                                                {msgDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                            </Typography>
                                                        </Box>
                                                    </Paper>

                                                    {/* ================= BELOW BUBBLE: REPLY, EDIT & DELETE ACTIONS ================= */}
                                                    {isSelectedForAction && !isMsgDeleted && (
                                                        <Paper
                                                            elevation={4}
                                                            sx={{
                                                                position: "absolute",
                                                                bottom: -46,
                                                                right: isMine ? 0 : "auto",
                                                                left: isMine ? "auto" : 0,
                                                                zIndex: 30,
                                                                bgcolor: "background.paper",
                                                                borderRadius: "16px",
                                                                px: 1.2,
                                                                py: 0.4,
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: 1,
                                                                border: "1.5px solid",
                                                                borderColor: "divider",
                                                                boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
                                                            }}
                                                        >
                                                            <Button
                                                                size="small"
                                                                startIcon={<ReplyIcon fontSize="small" />}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setReplyingToMsg(msg);
                                                                    setSelectedMsgForAction(null);
                                                                }}
                                                                sx={{ fontWeight: 800, fontSize: "0.75rem", textTransform: "none", py: 0.2 }}
                                                            >
                                                                {t("chat_reply_action", "Reply")}
                                                            </Button>

                                                            {String(msg.sender_id).toLowerCase() === currentUserIdStr && (
                                                                <Button
                                                                    size="small"
                                                                    startIcon={<EditIcon fontSize="small" />}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleOpenEditModal();
                                                                    }}
                                                                    sx={{ fontWeight: 800, fontSize: "0.75rem", textTransform: "none", py: 0.2 }}
                                                                >
                                                                    {t("chat_edit_action", "Edit")}
                                                                </Button>
                                                            )}

                                                            {(String(msg.sender_id).toLowerCase() === currentUserIdStr || isModerator) && (
                                                                <Button
                                                                    size="small"
                                                                    color="error"
                                                                    startIcon={<DeleteIcon fontSize="small" />}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleDeleteMessage();
                                                                    }}
                                                                    sx={{ fontWeight: 800, fontSize: "0.75rem", textTransform: "none", py: 0.2 }}
                                                                >
                                                                    {t("chat_delete_action", "Delete")}
                                                                </Button>
                                                            )}
                                                        </Paper>
                                                    )}

                                                    {/* Reactions Display Chips */}
                                                    {activeReactions.length > 0 && !isMsgDeleted && (
                                                        <Box
                                                            sx={{
                                                                display: "flex",
                                                                flexWrap: "wrap",
                                                                gap: 0.6,
                                                                mt: isSelectedForAction ? 3.5 : 0.6,
                                                                justifyContent: isMine ? "flex-end" : "flex-start",
                                                                transition: "margin 0.15s ease",
                                                            }}
                                                        >
                                                            {activeReactions.map(([emoji, uids]) => {
                                                                const isMyReaction = uids.includes(currentUserIdStr);
                                                                return (
                                                                    <Chip
                                                                        key={emoji}
                                                                        label={`${emoji} ${uids.length}`}
                                                                        size="small"
                                                                        onClick={() => handleToggleReaction(msg.id, emoji)}
                                                                        sx={{
                                                                            height: 24,
                                                                            fontSize: "0.75rem",
                                                                            fontWeight: 800,
                                                                            cursor: "pointer",
                                                                            bgcolor: isMyReaction
                                                                                ? theme.palette.mode === "dark"
                                                                                    ? "rgba(242, 169, 0, 0.28)"
                                                                                    : "rgba(0, 47, 108, 0.12)"
                                                                                : "background.paper",
                                                                            border: "1px solid",
                                                                            borderColor: isMyReaction ? "secondary.main" : "divider",
                                                                            boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                                                                            "&:hover": { transform: "scale(1.06)" },
                                                                        }}
                                                                    />
                                                                );
                                                            })}
                                                        </Box>
                                                    )}
                                                </Box>
                                            </Box>
                                        </React.Fragment>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </Box>

                        {/* Reply Preview Bar */}
                        {replyingToMsg && (
                            <Box
                                sx={{
                                    px: 2,
                                    py: 1,
                                    bgcolor: theme.palette.mode === "dark" ? "rgba(255,255,255,0.06)" : "grey.200",
                                    borderTop: "1px solid",
                                    borderColor: "divider",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                }}
                            >
                                <Box sx={{ borderLeft: "4px solid", borderLeftColor: "primary.main", pl: 1.5, minWidth: 0 }}>
                                    <Typography variant="caption" sx={{ fontWeight: 800, color: "primary.main", display: "block" }}>
                                        Replying to {replyingToMsg.sender_name}
                                    </Typography>
                                    <Typography variant="body2" noWrap sx={{ fontSize: "0.85rem", opacity: 0.85 }}>
                                        {replyingToMsg.content}
                                    </Typography>
                                </Box>
                                <IconButton size="small" onClick={() => setReplyingToMsg(null)}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}

                        {/* Modern Input Bar */}
                        <Box
                            component="form"
                            onSubmit={handleSendMessage}
                            sx={{
                                p: { xs: 1.5, sm: 2 },
                                bgcolor: "background.paper",
                                borderTop: "1px solid",
                                borderColor: "divider",
                                display: "flex",
                                gap: 1.5,
                                alignItems: "center",
                            }}
                        >
                            <TextField
                                fullWidth
                                placeholder={t("type_message_placeholder")}
                                value={messageInput}
                                onChange={(e) => setMessageInput(e.target.value)}
                                sx={{
                                    bgcolor: theme.palette.mode === "dark" ? "#1e1e1e" : "#F8FAFC",
                                    borderRadius: 3,
                                    "& .MuiOutlinedInput-root": {
                                        borderRadius: 3,
                                        fontSize: "1.05rem",
                                    },
                                }}
                            />
                            <IconButton
                                type="submit"
                                color="primary"
                                disabled={!messageInput.trim()}
                                sx={{
                                    width: 50,
                                    height: 50,
                                    bgcolor: "primary.main",
                                    color: "white",
                                    borderRadius: 3,
                                    boxShadow: "0 4px 12px rgba(0,47,108,0.3)",
                                    "&:hover": { bgcolor: "primary.dark" },
                                    "&.Mui-disabled": { bgcolor: "action.disabledBackground", color: "action.disabled" },
                                }}
                            >
                                <SendIcon />
                            </IconButton>
                        </Box>
                    </Box>
                )}
            </Paper>

            {/* Modal: Edit Message */}
            <Dialog
                open={Boolean(editingMessage)}
                onClose={() => setEditingMessage(null)}
                maxWidth="sm"
                fullWidth
                sx={{ "& .MuiDialog-paper": { m: 2, borderRadius: 3 } }}
            >
                <DialogTitle sx={{ fontWeight: 800 }}>
                    ✏️ {t("chat_edit_modal_title", "Edit Message")}
                </DialogTitle>
                <DialogContent>
                    <TextField
                        fullWidth
                        multiline
                        rows={3}
                        value={editContentInput}
                        onChange={(e) => setEditContentInput(e.target.value)}
                        sx={{ mt: 1 }}
                    />
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setEditingMessage(null)} disabled={isSavingEdit}>
                        {t("cancel_btn", "Cancel")}
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSaveEditedMessage}
                        disabled={isSavingEdit || !editContentInput.trim()}
                        sx={{ fontWeight: 800 }}
                    >
                        {isSavingEdit ? t("saving_status", "Saving…") : t("save_changes_btn", "Save Changes")}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Modal: Direct Chat Member List */}
            <Dialog open={openUserList} onClose={() => setOpenUserList(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>👥 {t("start_chat_with")}</DialogTitle>
                <DialogContent sx={{ p: 1 }}>
                    <List>
                        {members.map((member) => (
                            <ListItemButton
                                key={member.id}
                                onClick={() => handleStartDirectChat(member.id)}
                                sx={{ borderRadius: 2, mb: 0.5 }}
                            >
                                <ListItemIcon>
                                    <PersonIcon color="primary" />
                                </ListItemIcon>
                                <ListItemText
                                    primary={<Typography sx={{ fontWeight: 700 }}>{member.full_name}</Typography>}
                                    secondary={member.role}
                                />
                            </ListItemButton>
                        ))}
                    </List>
                </DialogContent>
            </Dialog>
        </Container>
    );
};