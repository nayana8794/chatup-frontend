// chatup/frontend/src/pages/Chat.tsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
    Avatar,
    Badge,
    Box,
    Button,
    Chip,
    CircularProgress,
    Container,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Fab,
    IconButton,
    InputAdornment,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Paper,
    Popover,
    Snackbar,
    Stack,
    TextField,
    Tooltip,
    Typography,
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
import SearchIcon from "@mui/icons-material/Search";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SentimentSatisfiedAltIcon from "@mui/icons-material/SentimentSatisfiedAlt";
import DoneIcon from "@mui/icons-material/Done";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import PushPinIcon from "@mui/icons-material/PushPin";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import DownloadIcon from "@mui/icons-material/Download";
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
    other_user_id?: string | null;
    is_online?: boolean;
    pinned_count?: number;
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
    attachment_url?: string | null;
    attachment_name?: string | null;
    attachment_type?: string | null;
    attachment_size?: number | null;
    is_pinned?: boolean;
    pinned_at?: string | null;
    pinned_by_id?: string | null;
    pinned_by_name?: string | null;
    translatedText?: string | null;
    isTranslating?: boolean;
    showTranslated?: boolean;
}

interface ReadReceiptItem {
    user_id: string;
    full_name: string;
    last_read_at: string;
}

interface Member {
    id: string;
    full_name: string;
    role: string;
}

const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

const QUICK_EMOJIS = ["👍", "❤️", "👏", "😂", "🎉", "🔥"];

const COMPOSER_EMOJIS = [
    "😊", "😂", "😍", "🙏", "👍", "👏", "🎉", "🔥",
    "❤️", "💛", "💙", "✨", "🤝", "👋", "📅", "📍",
    "✅", "⭐", "🎯", "💡", "☕", "🥂", "🙌", "😮",
];

const SENDER_COLORS_LIGHT = [
    "#0052A3",
    "#0D7A5F",
    "#B45309",
    "#7C3AED",
    "#BE185D",
    "#0E7490",
    "#4338CA",
    "#9A3412",
];

const SENDER_COLORS_DARK = [
    "#60A5FA",
    "#34D399",
    "#FBBF24",
    "#A78BFA",
    "#F472B6",
    "#22D3EE",
    "#818CF8",
    "#FB923C",
];

const parseUtcDate = (dateStr: string): Date => {
    if (!dateStr) return new Date();
    return new Date(
        dateStr.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(dateStr) ? dateStr : `${dateStr}Z`
    );
};

const getActiveLocale = (lang: string): string => {
    const code = (lang || "en").slice(0, 2).toLowerCase();
    if (code === "fi") return "fi-FI";
    if (code === "sv" || code === "sw") return "sv-SE";
    if (code === "de") return "de-DE";
    return "en-GB";
};

const getInitials = (name: string): string => {
    const parts = (name || "?").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getSenderColor = (senderKey: string, isDark: boolean): string => {
    let hash = 0;
    for (let i = 0; i < senderKey.length; i++) {
        hash = senderKey.charCodeAt(i) + ((hash << 5) - hash);
    }
    const palette = isDark ? SENDER_COLORS_DARK : SENDER_COLORS_LIGHT;
    return palette[Math.abs(hash) % palette.length];
};

const formatFileSize = (bytes?: number | null): string => {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const buildPreviewLabel = (msg: { content?: string; attachment_type?: string | null; attachment_name?: string | null; is_deleted?: boolean }): string => {
    if (msg.is_deleted) return "This message was deleted";
    if (msg.content && msg.content.trim()) return msg.content;
    if (msg.attachment_type === "image") return `Photo: ${msg.attachment_name || "image"}`;
    if (msg.attachment_name) return `File: ${msg.attachment_name}`;
    return "";
};

const highlightText = (text: string, query: string): React.ReactNode => {
    const clean = query.trim();
    if (!clean) return text;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "gi");
    const parts = text.split(regex);
    return parts.map((part, idx) =>
        part.toLowerCase() === clean.toLowerCase() ? (
            <Box
                key={idx}
                component="mark"
                sx={{
                    bgcolor: "#F2A900",
                    color: "#002F6C",
                    borderRadius: 0.6,
                    px: 0.3,
                    fontWeight: 800,
                }}
            >
                {part}
            </Box>
        ) : (
            <React.Fragment key={idx}>{part}</React.Fragment>
        )
    );
};

export const Chat: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const { refreshUnread, onlineUserIds } = useRealtime();
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));
    const activeLocale = getActiveLocale(i18n.language);

    const isOfficer = [
        "SUPER_ADMIN",
        "DISTRICT_GOVERNOR",
        "PRESIDENT",
        "VICE_PRESIDENT",
        "SECRETARY",
        "VICE_SECRETARY",
        "TREASURER",
    ].includes(user?.role || "");

    const isBoardRole = [
        "SUPER_ADMIN",
        "PRESIDENT",
        "VICE_PRESIDENT",
        "SECRETARY",
        "VICE_SECRETARY",
        "PLANNER",
        "VICE_PLANNER",
        "TREASURER",
        "VICE_TREASURER",
    ].includes(user?.role || "");

    const isModerator = [
        "SUPER_ADMIN",
        "PRESIDENT",
        "VICE_PRESIDENT",
    ].includes(user?.role || "");

    const [rooms, setRooms] = useState<ChatRoom[]>([]);
    const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [readReceipts, setReadReceipts] = useState<ReadReceiptItem[]>([]);
    const [pinnedMessages, setPinnedMessages] = useState<ChatMessage[]>([]);
    const [messageInput, setMessageInput] = useState("");
    const [replyingToMsg, setReplyingToMsg] = useState<ChatMessage | null>(null);

    // Attachment Upload States
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
    const [uploadingAttachment, setUploadingAttachment] = useState(false);

    // Typing Indicator States: { userId: userName }
    const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

    const [loadingRooms, setLoadingRooms] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);

    const [openUserList, setOpenUserList] = useState(false);
    const [members, setMembers] = useState<Member[]>([]);
    const [showMobileChat, setShowMobileChat] = useState(false);

    // Search states
    const [roomSearchQuery, setRoomSearchQuery] = useState("");
    const [showInChatSearch, setShowInChatSearch] = useState(false);
    const [inChatSearchQuery, setInChatSearchQuery] = useState("");

    // Dialog / Action states
    const [selectedMsgForAction, setSelectedMsgForAction] = useState<ChatMessage | null>(null);
    const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
    const [editContentInput, setEditContentInput] = useState("");
    const [isSavingEdit, setIsSavingEdit] = useState(false);
    const [emojiAnchorEl, setEmojiAnchorEl] = useState<HTMLElement | null>(null);
    const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
    const [pinnedModalOpen, setPinnedModalOpen] = useState(false);
    const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    // Smart Scroll states
    const [isScrolledUp, setIsScrolledUp] = useState(false);
    const [unreadBelowCount, setUnreadBelowCount] = useState(0);

    const socketRef = useRef<WebSocket | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const composerInputRef = useRef<HTMLInputElement | null>(null);
    const isScrolledUpRef = useRef(false);
    const prevRoomIdRef = useRef<string | null>(null);
    const prevMessagesLenRef = useRef(0);
    const forceScrollBottomRef = useRef(true);
    const isTypingSentRef = useRef(false);
    const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const remoteTypingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

    const currentUserIdStr = String(user?.user_id || "").toLowerCase();
    const hideOuterHeaderOnMobile = isMobile && showMobileChat;
    const canPinInActiveRoom = activeRoom?.room_type === "DIRECT" || isBoardRole;

    const clearPendingAttachment = useCallback(() => {
        if (pendingPreviewUrl) {
            URL.revokeObjectURL(pendingPreviewUrl);
        }
        setPendingFile(null);
        setPendingPreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }, [pendingPreviewUrl]);

    useEffect(() => {
        return () => {
            if (pendingPreviewUrl) {
                URL.revokeObjectURL(pendingPreviewUrl);
            }
        };
    }, [pendingPreviewUrl]);

    const sendTypingStatus = useCallback((isTyping: boolean) => {
        const ws = socketRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if (isTypingSentRef.current === isTyping) return;
        isTypingSentRef.current = isTyping;
        ws.send(JSON.stringify({ type: "typing", is_typing: isTyping }));
    }, []);

    const clearTypingState = useCallback(() => {
        if (typingStopTimerRef.current) {
            clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = null;
        }
        sendTypingStatus(false);
    }, [sendTypingStatus]);

    const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
        messagesEndRef.current?.scrollIntoView({ behavior });
        setUnreadBelowCount(0);
        setIsScrolledUp(false);
        isScrolledUpRef.current = false;
    }, []);

    const handleMessagesScroll = () => {
        const el = messagesContainerRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        const scrolledUp = distanceFromBottom > 180;
        setIsScrolledUp(scrolledUp);
        isScrolledUpRef.current = scrolledUp;
        if (!scrolledUp && unreadBelowCount > 0) {
            setUnreadBelowCount(0);
        }
    };

    useEffect(() => {
        if (forceScrollBottomRef.current && messages.length > 0 && !loadingMessages) {
            scrollToBottom("auto");
            forceScrollBottomRef.current = false;
            prevMessagesLenRef.current = messages.length;
            return;
        }

        if (messages.length > prevMessagesLenRef.current) {
            const addedCount = messages.length - prevMessagesLenRef.current;
            const lastMsg = messages[messages.length - 1];
            const isFromMe = String(lastMsg?.sender_id || "").toLowerCase() === currentUserIdStr;

            if (isFromMe || !isScrolledUpRef.current) {
                scrollToBottom("smooth");
            } else {
                setUnreadBelowCount((prev) => prev + addedCount);
            }
        }
        prevMessagesLenRef.current = messages.length;
    }, [messages, loadingMessages, currentUserIdStr, scrollToBottom]);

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
            const res = await apiClient.get<ChatRoom[]>("/chat/rooms");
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

        if (prevRoomIdRef.current !== activeRoom.id) {
            forceScrollBottomRef.current = true;
            prevRoomIdRef.current = activeRoom.id;
            prevMessagesLenRef.current = 0;
            setUnreadBelowCount(0);
            setIsScrolledUp(false);
            isScrolledUpRef.current = false;
            setTypingUsers({});
        }

        const timer = setTimeout(async () => {
            try {
                setLoadingMessages(true);
                const [msgRes, receiptRes, pinRes] = await Promise.all([
                    apiClient.get<ChatMessage[]>(`/chat/rooms/${activeRoom.id}/messages`),
                    apiClient.get<ReadReceiptItem[]>(`/chat/rooms/${activeRoom.id}/read-receipts`).catch(() => ({ data: [] })),
                    apiClient.get<ChatMessage[]>(`/chat/rooms/${activeRoom.id}/pinned`).catch(() => ({ data: [] })),
                ]);
                setMessages(msgRes.data);
                setReadReceipts(receiptRes.data);
                setPinnedMessages(pinRes.data);
                void markAsRead(activeRoom.id);
            } catch (err) {
                console.error(err);
            } finally {
                setLoadingMessages(false);
            }
        }, 0);

        return () => clearTimeout(timer);
    }, [activeRoom, markAsRead]);

    // WebSocket Connection & Real-time Events
    useEffect(() => {
        if (!activeRoom) return;

        const token = localStorage.getItem("chatup_token");
        if (!token) return;

        let ws: WebSocket | null = null;
        let pingInterval: ReturnType<typeof setInterval> | null = null;
        let isCancelled = false;
        const timersRef = remoteTypingTimersRef.current;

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

                    if (data.type === "pong") return;

                    if (data.type === "CHAT_TYPING") {
                        const uid = String(data.user_id || "").toLowerCase();
                        if (!uid || uid === currentUserIdStr) return;

                        if (timersRef[uid]) {
                            clearTimeout(timersRef[uid]);
                            delete timersRef[uid];
                        }

                        if (data.is_typing) {
                            setTypingUsers((prev) => ({ ...prev, [uid]: data.user_name || "Member" }));
                            timersRef[uid] = setTimeout(() => {
                                setTypingUsers((prev) => {
                                    const next = { ...prev };
                                    delete next[uid];
                                    return next;
                                });
                                delete timersRef[uid];
                            }, 3800);
                        } else {
                            setTypingUsers((prev) => {
                                if (!prev[uid]) return prev;
                                const next = { ...prev };
                                delete next[uid];
                                return next;
                            });
                        }
                        return;
                    }

                    if (data.type === "CHAT_READ_RECEIPT") {
                        const readerUid = String(data.user_id || "").toLowerCase();
                        if (!readerUid) return;
                        setReadReceipts((prev) => {
                            const others = prev.filter((r) => String(r.user_id).toLowerCase() !== readerUid);
                            return [
                                {
                                    user_id: data.user_id,
                                    full_name: data.full_name || "Member",
                                    last_read_at: data.last_read_at,
                                },
                                ...others,
                            ];
                        });
                        return;
                    }

                    if (data.type === "CHAT_MESSAGE_PINNED") {
                        const isPinnedNow = Boolean(data.is_pinned);
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === data.id
                                    ? {
                                        ...m,
                                        is_pinned: isPinnedNow,
                                        pinned_at: data.pinned_at || null,
                                        pinned_by_id: data.pinned_by_id || null,
                                        pinned_by_name: data.pinned_by_name || null,
                                    }
                                    : m
                            )
                        );
                        setPinnedMessages((prev) => {
                            const without = prev.filter((p) => p.id !== data.id);
                            if (!isPinnedNow) return without;
                            return [
                                {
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
                                    attachment_url: data.attachment_url || null,
                                    attachment_name: data.attachment_name || null,
                                    attachment_type: data.attachment_type || null,
                                    attachment_size: data.attachment_size || null,
                                    is_pinned: true,
                                    pinned_at: data.pinned_at || null,
                                    pinned_by_id: data.pinned_by_id || null,
                                    pinned_by_name: data.pinned_by_name || null,
                                },
                                ...without,
                            ];
                        });
                        return;
                    }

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
                        setPinnedMessages((prev) =>
                            prev.map((m) =>
                                m.id === data.id
                                    ? { ...m, content: data.content, is_edited: true, edited_at: data.edited_at }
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
                                        attachment_url: null,
                                        attachment_name: null,
                                        attachment_type: null,
                                        attachment_size: null,
                                        is_pinned: false,
                                        pinned_at: null,
                                        pinned_by_id: null,
                                        pinned_by_name: null,
                                    }
                                    : m
                            )
                        );
                        setPinnedMessages((prev) => prev.filter((p) => p.id !== data.id));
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

                    if (data.type === "NEW_CHAT_MESSAGE" || data.content || data.attachment_url) {
                        const incomingMessage: ChatMessage = {
                            id: data.id,
                            room_id: data.room_id,
                            sender_id: data.sender_id,
                            sender_name: data.sender_name,
                            sender_role: data.sender_role,
                            content: data.content || "",
                            created_at: data.created_at,
                            is_edited: data.is_edited || false,
                            edited_at: data.edited_at,
                            is_deleted: data.is_deleted || false,
                            reactions: data.reactions || {},
                            reply_to_id: data.reply_to_id || null,
                            reply_snippet: data.reply_snippet || null,
                            attachment_url: data.attachment_url || null,
                            attachment_name: data.attachment_name || null,
                            attachment_type: data.attachment_type || null,
                            attachment_size: data.attachment_size || null,
                            is_pinned: data.is_pinned || false,
                            pinned_at: data.pinned_at || null,
                            pinned_by_id: data.pinned_by_id || null,
                            pinned_by_name: data.pinned_by_name || null,
                        };

                        setMessages((prev) => {
                            if (prev.some((m) => m.id === incomingMessage.id)) return prev;
                            return [...prev, incomingMessage];
                        });

                        // Clear typing indicator immediately for the sender
                        const senderUid = String(incomingMessage.sender_id || "").toLowerCase();
                        if (senderUid && senderUid !== currentUserIdStr) {
                            if (timersRef[senderUid]) {
                                clearTimeout(timersRef[senderUid]);
                                delete timersRef[senderUid];
                            }
                            setTypingUsers((prev) => {
                                if (!prev[senderUid]) return prev;
                                const next = { ...prev };
                                delete next[senderUid];
                                return next;
                            });
                        }

                        // Keep room list preview updated instantly
                        setRooms((prev) =>
                            prev.map((r) =>
                                r.id === incomingMessage.room_id
                                    ? {
                                        ...r,
                                        last_message: buildPreviewLabel(incomingMessage),
                                        last_message_time: incomingMessage.created_at,
                                    }
                                    : r
                            )
                        );

                        if (senderUid !== currentUserIdStr) {
                            playNotificationChime();
                            if (ws && ws.readyState === WebSocket.OPEN) {
                                ws.send(JSON.stringify({ type: "mark-read" }));
                            }
                            void markAsRead(activeRoom.id);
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
            Object.values(timersRef).forEach((timerId) => clearTimeout(timerId));
            clearTypingState();
            if (ws) ws.close();
        };
    }, [activeRoom, currentUserIdStr, refreshUnread, markAsRead, clearTypingState]);

    const handleComposerChange = (value: string) => {
        setMessageInput(value);
        if (value.trim()) {
            sendTypingStatus(true);
            if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = setTimeout(() => {
                sendTypingStatus(false);
            }, 2200);
        } else {
            clearTypingState();
        }
    };

    const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > MAX_ATTACHMENT_BYTES) {
            alert(t("chat_file_too_large", "File is too large. Maximum size is 15 MB."));
            e.target.value = "";
            return;
        }
        if (pendingPreviewUrl) {
            URL.revokeObjectURL(pendingPreviewUrl);
        }
        setPendingFile(file);
        if (file.type.startsWith("image/")) {
            setPendingPreviewUrl(URL.createObjectURL(file));
        } else {
            setPendingPreviewUrl(null);
        }
    };

    const sendMessage = async () => {
        if (!activeRoom || uploadingAttachment) return;
        const text = messageInput.trim();

        // Attachment upload flow (Cloudinary via backend)
        if (pendingFile) {
            const formData = new FormData();
            formData.append("file", pendingFile);
            formData.append("content", text);
            if (replyingToMsg) {
                formData.append("reply_to_id", replyingToMsg.id);
            }

            setUploadingAttachment(true);
            clearTypingState();
            try {
                await apiClient.post(`/chat/rooms/${activeRoom.id}/attachments`, formData, {
                    headers: { "Content-Type": "multipart/form-data" },
                });
                setMessageInput("");
                setReplyingToMsg(null);
                setEmojiAnchorEl(null);
                clearPendingAttachment();
            } catch (err: any) {
                alert(err.response?.data?.detail || t("chat_upload_failed", "Failed to upload attachment"));
            } finally {
                setUploadingAttachment(false);
            }
            return;
        }

        if (!text) return;

        const payloadData: { content: string; reply_to_id?: string } = {
            content: text,
            reply_to_id: replyingToMsg ? replyingToMsg.id : undefined,
        };

        setMessageInput("");
        setReplyingToMsg(null);
        setEmojiAnchorEl(null);
        clearTypingState();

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

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        await sendMessage();
    };

    const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Enter" && !e.shiftKey && !isMobile) {
            e.preventDefault();
            void sendMessage();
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

    const handleTogglePin = async (msg: ChatMessage) => {
        setSelectedMsgForAction(null);
        const nextPinned = !msg.is_pinned;
        try {
            await apiClient.post(`/chat/messages/${msg.id}/pin`, { pinned: nextPinned });
            setToastMsg(
                nextPinned
                    ? t("chat_message_pinned_toast", "Message pinned")
                    : t("chat_message_unpinned_toast", "Message unpinned")
            );
        } catch (err: any) {
            alert(err.response?.data?.detail || t("chat_pin_failed", "Failed to update pin status"));
        }
    };

    const handleCopyMessage = async (msg: ChatMessage) => {
        setSelectedMsgForAction(null);
        const textToCopy =
            msg.showTranslated && msg.translatedText
                ? msg.translatedText
                : msg.content || msg.attachment_url || "";
        try {
            await navigator.clipboard.writeText(textToCopy);
            setToastMsg(t("chat_copied_toast", "Message copied"));
        } catch {
            setToastMsg(t("chat_copy_failed", "Could not copy message"));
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

    const handleJumpToMessage = (targetId?: string | null) => {
        if (!targetId) return;
        setPinnedModalOpen(false);
        const targetEl = msgRefs.current[targetId];
        if (targetEl) {
            targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
            setHighlightedMsgId(targetId);
            setTimeout(() => {
                setHighlightedMsgId((prev) => (prev === targetId ? null : prev));
            }, 1600);
        }
    };

    const handleStartDirectChat = async (targetUserId: string) => {
        try {
            const res = await apiClient.post("/chat/direct", { target_user_id: targetUserId });
            setOpenUserList(false);
            await fetchRooms();
            selectRoom(res.data);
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
        clearTypingState();
        clearPendingAttachment();
        setActiveRoom(room);
        setSelectedMsgForAction(null);
        setReplyingToMsg(null);
        setShowInChatSearch(false);
        setInChatSearchQuery("");
        setEmojiAnchorEl(null);
        markAsRead(room.id);
        if (isMobile) {
            setShowMobileChat(true);
        }
    };

    const handleBackToDashboard = () => {
        clearTypingState();
        refreshUnread();
        onBack();
    };

    const getDateSeparatorLabel = (dateStr: string) => {
        const d = parseUtcDate(dateStr);
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);

        const isSameDay = (d1: Date, d2: Date) =>
            d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate();

        if (isSameDay(d, today)) return t("chat_date_today", "Today");
        if (isSameDay(d, yesterday)) return t("chat_date_yesterday", "Yesterday");

        return d.toLocaleDateString(activeLocale, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: d.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
        });
    };

    const formatRoomTimestamp = (dateStr?: string) => {
        if (!dateStr) return "";
        const d = parseUtcDate(dateStr);
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);

        const isSameDay = (d1: Date, d2: Date) =>
            d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate();

        if (isSameDay(d, today)) {
            return d.toLocaleTimeString(activeLocale, { hour: "2-digit", minute: "2-digit" });
        }
        if (isSameDay(d, yesterday)) {
            return t("chat_date_yesterday", "Yesterday");
        }
        return d.toLocaleDateString(activeLocale, { day: "numeric", month: "short" });
    };

    const parseMessageDateKey = (dateStr: string) => {
        const d = parseUtcDate(dateStr);
        return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    };

    const isRoomUserOnline = useCallback(
        (room: ChatRoom | null): boolean => {
            if (!room || room.room_type !== "DIRECT" || !room.other_user_id) return false;
            const targetId = String(room.other_user_id).toLowerCase();
            if (onlineUserIds.length > 0) {
                return onlineUserIds.includes(targetId);
            }
            return Boolean(room.is_online);
        },
        [onlineUserIds]
    );

    const getMessageReaders = useCallback(
        (msg: ChatMessage): ReadReceiptItem[] => {
            const msgMs = parseUtcDate(msg.created_at).getTime();
            return readReceipts.filter((r) => {
                if (String(r.user_id).toLowerCase() === currentUserIdStr) return false;
                return parseUtcDate(r.last_read_at).getTime() >= msgMs;
            });
        },
        [readReceipts, currentUserIdStr]
    );

    const filteredRooms = useMemo(() => {
        const q = roomSearchQuery.trim().toLowerCase();
        if (!q) return rooms;
        return rooms.filter(
            (r) =>
                r.name.toLowerCase().includes(q) ||
                (r.last_message || "").toLowerCase().includes(q)
        );
    }, [rooms, roomSearchQuery]);

    const displayedMessages = useMemo(() => {
        const q = inChatSearchQuery.trim().toLowerCase();
        if (!q) return messages;
        return messages.filter(
            (m) =>
                !m.is_deleted &&
                (m.content.toLowerCase().includes(q) ||
                    (m.translatedText || "").toLowerCase().includes(q) ||
                    (m.attachment_name || "").toLowerCase().includes(q) ||
                    m.sender_name.toLowerCase().includes(q))
        );
    }, [messages, inChatSearchQuery]);

    const isGroupRoom = activeRoom?.room_type !== "DIRECT";
    const typingNames = Object.values(typingUsers);
    const typingLabel =
        typingNames.length === 1
            ? `${typingNames[0]} ${t("chat_is_typing", "is typing…")}`
            : typingNames.length > 1
                ? `${typingNames.length} ${t("chat_members_typing", "members are typing…")}`
                : "";

    const renderRoomAvatar = (room: ChatRoom | null, size = 44, showOnlineDot = false) => {
        if (!room) return null;
        let avatarNode: React.ReactNode;
        if (room.room_type === "GENERAL") {
            avatarNode = (
                <Avatar
                    sx={{
                        width: size,
                        height: size,
                        bgcolor: isDark ? "rgba(242, 169, 0, 0.2)" : "#002F6C",
                        color: isDark ? "#F2A900" : "#FFFFFF",
                        fontWeight: 900,
                    }}
                >
                    <TagIcon fontSize={size < 40 ? "small" : "medium"} />
                </Avatar>
            );
        } else if (room.room_type === "BOARD") {
            avatarNode = (
                <Avatar
                    sx={{
                        width: size,
                        height: size,
                        bgcolor: isDark ? "rgba(194, 24, 91, 0.25)" : "#880E4F",
                        color: isDark ? "#F48FB1" : "#FFFFFF",
                    }}
                >
                    <LockIcon fontSize={size < 40 ? "small" : "medium"} />
                </Avatar>
            );
        } else {
            avatarNode = (
                <Avatar
                    sx={{
                        width: size,
                        height: size,
                        bgcolor: getSenderColor(room.name, isDark),
                        color: "#FFFFFF",
                        fontWeight: 900,
                        fontSize: size < 40 ? "0.82rem" : "0.95rem",
                    }}
                >
                    {getInitials(room.name)}
                </Avatar>
            );
        }

        if (showOnlineDot && room.room_type === "DIRECT" && isRoomUserOnline(room)) {
            return (
                <Badge
                    overlap="circular"
                    anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                    variant="dot"
                    sx={{
                        "& .MuiBadge-badge": {
                            bgcolor: "#10B981",
                            color: "#10B981",
                            width: 11,
                            height: 11,
                            borderRadius: "50%",
                            border: "2px solid",
                            borderColor: "background.paper",
                        },
                    }}
                >
                    {avatarNode}
                </Badge>
            );
        }

        return avatarNode;
    };

    const getRoomSubtitle = (room: ChatRoom | null) => {
        if (!room) return "";
        if (typingLabel) return typingLabel;
        if (room.room_type === "GENERAL") return t("general_chat_desc");
        if (room.room_type === "BOARD") return t("board_chat_desc");
        return isRoomUserOnline(room)
            ? t("chat_online_status", "Online")
            : t("chat_direct_subtitle", "Direct 1-on-1 conversation");
    };

    const latestPinned = pinnedMessages.length > 0 ? pinnedMessages[0] : null;
    const chatWallpaperBg = isDark
        ? "radial-gradient(rgba(242, 169, 0, 0.065) 1px, transparent 1px)"
        : "radial-gradient(rgba(0, 47, 108, 0.06) 1px, transparent 1px)";

    return (
        <Container
            maxWidth="xl"
            disableGutters={hideOuterHeaderOnMobile}
            sx={{
                py: hideOuterHeaderOnMobile ? 0 : { xs: 1, sm: 3 },
                px: hideOuterHeaderOnMobile ? 0 : { xs: 1, sm: 3 },
                flex: { xs: 1, sm: "none" },
                display: { xs: "flex", sm: "block" },
                flexDirection: "column",
                minHeight: { xs: 0, sm: "auto" },
            }}
        >
            {/* Outer Header Bar */}
            {!hideOuterHeaderOnMobile && (
                <Stack
                    useFlexGap
                    direction={{ xs: "column", sm: "row" }}
                    spacing={{ xs: 1.2, sm: 2 }}
                    sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: "stretch", sm: "center" },
                        mb: { xs: 1.5, sm: 2.5 },
                        flexShrink: 0,
                    }}
                >
                    <Button
                        startIcon={<ArrowBackIcon />}
                        onClick={handleBackToDashboard}
                        variant="outlined"
                        sx={{
                            fontWeight: "bold",
                            minHeight: 44,
                            borderRadius: 2.5,
                            display: { xs: "none", sm: "inline-flex" },
                        }}
                    >
                        {t("back_to_dashboard")}
                    </Button>

                    <Typography
                        variant="h5"
                        sx={{
                            fontWeight: 900,
                            textAlign: { xs: "center", sm: "left" },
                            color: isDark ? "#F2A900" : "primary.main",
                            fontSize: { xs: "1.25rem", sm: "1.5rem" },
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
                            sx={{ fontWeight: "bold", minHeight: 44, borderRadius: 2.5 }}
                        >
                            {t("start_chat_with")}
                        </Button>
                    ) : (
                        <Box sx={{ width: { xs: 0, sm: 160 }, display: { xs: "none", sm: "block" } }} />
                    )}
                </Stack>
            )}

            <Paper
                elevation={hideOuterHeaderOnMobile ? 0 : 4}
                sx={{
                    flex: { xs: 1, sm: "none" },
                    minHeight: { xs: 0, sm: "auto" },
                    height: { xs: "auto", sm: "78vh" },
                    borderRadius: hideOuterHeaderOnMobile ? 0 : { xs: 3, sm: 4 },
                    overflow: "hidden",
                    display: "flex",
                    border: hideOuterHeaderOnMobile ? "none" : "1px solid",
                    borderColor: "divider",
                }}
            >
                {/* ================= LEFT COLUMN: CHANNELS & DIRECT CHATS ================= */}
                {(!isMobile || !showMobileChat) && (
                    <Box
                        sx={{
                            width: { xs: "100%", md: 340 },
                            borderRight: { xs: "none", md: "1px solid" },
                            borderColor: "divider",
                            display: "flex",
                            flexDirection: "column",
                            minHeight: 0,
                            bgcolor: "background.paper",
                        }}
                    >
                        <Box
                            sx={{
                                px: 2,
                                py: 1.5,
                                bgcolor: isDark ? "rgba(255,255,255,0.03)" : "#F4F7FB",
                                flexShrink: 0,
                            }}
                        >
                            <Stack
                                direction="row"
                                sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.2 }}
                            >
                                <Typography
                                    variant="subtitle1"
                                    sx={{
                                        fontWeight: 900,
                                        color: isDark ? "#F2A900" : "primary.main",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 1,
                                    }}
                                >
                                    <ChatUpLogo size={26} useClubCrest />
                                    {t("chat_channels_header", "Channels & Chats")}
                                </Typography>

                                <Chip
                                    label={rooms.length}
                                    size="small"
                                    sx={{
                                        height: 22,
                                        fontWeight: 800,
                                        fontSize: "0.72rem",
                                        bgcolor: isDark ? "rgba(242, 169, 0, 0.18)" : "rgba(0, 47, 108, 0.1)",
                                        color: isDark ? "#F2A900" : "#002F6C",
                                    }}
                                />
                            </Stack>

                            <TextField
                                fullWidth
                                size="small"
                                placeholder={t("chat_search_rooms", "Search chats…")}
                                value={roomSearchQuery}
                                onChange={(e) => setRoomSearchQuery(e.target.value)}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchIcon fontSize="small" color="action" />
                                            </InputAdornment>
                                        ),
                                        endAdornment: roomSearchQuery ? (
                                            <InputAdornment position="end">
                                                <IconButton size="small" onClick={() => setRoomSearchQuery("")}>
                                                    <CloseIcon fontSize="small" />
                                                </IconButton>
                                            </InputAdornment>
                                        ) : undefined,
                                    },
                                }}
                                sx={{
                                    bgcolor: "background.paper",
                                    borderRadius: 5,
                                    "& .MuiOutlinedInput-root": {
                                        borderRadius: 5,
                                        fontSize: "0.92rem",
                                        "& fieldset": { borderColor: "divider" },
                                    },
                                }}
                            />
                        </Box>

                        <Divider />

                        {loadingRooms ? (
                            <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
                                <CircularProgress size={36} />
                            </Box>
                        ) : filteredRooms.length === 0 ? (
                            <Box sx={{ textAlign: "center", p: 4, color: "text.secondary" }}>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {t("chat_no_rooms_found", "No matching chats")}
                                </Typography>
                            </Box>
                        ) : (
                            <List disablePadding sx={{ flex: 1, overflowY: "auto" }}>
                                {filteredRooms.map((room, idx) => {
                                    const isSelected = activeRoom?.id === room.id && !isMobile;
                                    const hasUnread = room.unread_count > 0;
                                    return (
                                        <React.Fragment key={room.id}>
                                            <ListItemButton
                                                selected={isSelected}
                                                onClick={() => selectRoom(room)}
                                                sx={{
                                                    py: 1.5,
                                                    px: 2,
                                                    gap: 1.5,
                                                    alignItems: "center",
                                                    "&.Mui-selected": {
                                                        bgcolor: isDark
                                                            ? "rgba(242, 169, 0, 0.14)"
                                                            : "rgba(0, 47, 108, 0.08)",
                                                        borderLeft: "4px solid",
                                                        borderLeftColor: isDark ? "#F2A900" : "#002F6C",
                                                    },
                                                    "&.Mui-selected:hover": {
                                                        bgcolor: isDark
                                                            ? "rgba(242, 169, 0, 0.2)"
                                                            : "rgba(0, 47, 108, 0.12)",
                                                    },
                                                }}
                                            >
                                                <Box sx={{ flexShrink: 0 }}>
                                                    {renderRoomAvatar(room, 46, true)}
                                                </Box>

                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Stack
                                                        direction="row"
                                                        sx={{
                                                            justifyContent: "space-between",
                                                            alignItems: "baseline",
                                                            gap: 1,
                                                            mb: 0.3,
                                                        }}
                                                    >
                                                        <Typography
                                                            noWrap
                                                            sx={{
                                                                fontWeight: hasUnread || isSelected ? 900 : 700,
                                                                fontSize: "0.98rem",
                                                                color: "text.primary",
                                                            }}
                                                        >
                                                            {room.name}
                                                        </Typography>
                                                        {room.last_message_time && (
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    flexShrink: 0,
                                                                    fontSize: "0.72rem",
                                                                    fontWeight: hasUnread ? 800 : 600,
                                                                    color: hasUnread
                                                                        ? isDark
                                                                            ? "#F2A900"
                                                                            : "#002F6C"
                                                                        : "text.secondary",
                                                                }}
                                                            >
                                                                {formatRoomTimestamp(room.last_message_time)}
                                                            </Typography>
                                                        )}
                                                    </Stack>

                                                    <Stack
                                                        direction="row"
                                                        sx={{
                                                            justifyContent: "space-between",
                                                            alignItems: "center",
                                                            gap: 1,
                                                        }}
                                                    >
                                                        <Typography
                                                            noWrap
                                                            variant="body2"
                                                            sx={{
                                                                color: hasUnread ? "text.primary" : "text.secondary",
                                                                fontWeight: hasUnread ? 600 : 400,
                                                                fontSize: "0.86rem",
                                                            }}
                                                        >
                                                            {room.last_message || t("chat_no_messages_yet", "No messages here yet")}
                                                        </Typography>

                                                        {hasUnread && (
                                                            <Chip
                                                                label={room.unread_count > 99 ? "99+" : room.unread_count}
                                                                size="small"
                                                                color="error"
                                                                sx={{
                                                                    height: 20,
                                                                    minWidth: 22,
                                                                    fontWeight: 900,
                                                                    fontSize: "0.7rem",
                                                                    "& .MuiChip-label": { px: 0.7 },
                                                                }}
                                                            />
                                                        )}
                                                    </Stack>
                                                </Box>
                                            </ListItemButton>
                                            {idx < filteredRooms.length - 1 && (
                                                <Divider variant="inset" component="li" sx={{ ml: 9.5 }} />
                                            )}
                                        </React.Fragment>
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
                            bgcolor: isDark ? "#0E141B" : "#EEF2F7",
                            backgroundImage: chatWallpaperBg,
                            backgroundSize: "18px 18px",
                            minWidth: 0,
                            minHeight: 0,
                            position: "relative",
                        }}
                    >
                        {selectedMsgForAction && (
                            <Box
                                onClick={() => setSelectedMsgForAction(null)}
                                sx={{
                                    position: "fixed",
                                    inset: 0,
                                    zIndex: 25,
                                    bgcolor: "transparent",
                                }}
                            />
                        )}

                        {/* Conversation Header */}
                        <Box
                            sx={{
                                px: { xs: 1, sm: 2 },
                                py: { xs: 1, sm: 1.3 },
                                bgcolor: isDark ? "#1B2430" : "#002F6C",
                                color: "#FFFFFF",
                                borderBottom: "1px solid",
                                borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(242, 169, 0, 0.35)",
                                display: "flex",
                                alignItems: "center",
                                gap: 1.2,
                                flexShrink: 0,
                                boxShadow: "0 2px 8px rgba(0,0,0,0.14)",
                                zIndex: 20,
                            }}
                        >
                            {isMobile && (
                                <IconButton
                                    onClick={() => {
                                        clearTypingState();
                                        setShowMobileChat(false);
                                        setSelectedMsgForAction(null);
                                        setShowInChatSearch(false);
                                        setInChatSearchQuery("");
                                    }}
                                    sx={{ color: "#FFFFFF", p: 0.9 }}
                                >
                                    <ArrowBackIcon />
                                </IconButton>
                            )}

                            {renderRoomAvatar(activeRoom, 40, true)}

                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography
                                    variant="subtitle1"
                                    noWrap
                                    sx={{ fontWeight: 900, lineHeight: 1.2, fontSize: { xs: "1rem", sm: "1.08rem" } }}
                                >
                                    {activeRoom?.name}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    noWrap
                                    sx={{
                                        display: "block",
                                        color: typingLabel
                                            ? "#F2A900"
                                            : isRoomUserOnline(activeRoom)
                                                ? "#6EE7B7"
                                                : "rgba(255,255,255,0.78)",
                                        fontWeight: typingLabel || isRoomUserOnline(activeRoom) ? 800 : 400,
                                        fontSize: "0.74rem",
                                    }}
                                >
                                    {getRoomSubtitle(activeRoom)}
                                </Typography>
                            </Box>

                            {pinnedMessages.length > 0 && (
                                <Tooltip title={t("chat_pinned_messages_title", "Pinned Messages")}>
                                    <IconButton
                                        onClick={() => setPinnedModalOpen(true)}
                                        sx={{ color: "#F2A900" }}
                                    >
                                        <Badge badgeContent={pinnedMessages.length} color="warning">
                                            <PushPinIcon fontSize="small" />
                                        </Badge>
                                    </IconButton>
                                </Tooltip>
                            )}

                            <Tooltip title={t("chat_search_messages", "Search messages")}>
                                <IconButton
                                    onClick={() => {
                                        setShowInChatSearch((prev) => {
                                            if (prev) setInChatSearchQuery("");
                                            return !prev;
                                        });
                                    }}
                                    sx={{
                                        color: showInChatSearch ? "#F2A900" : "#FFFFFF",
                                        bgcolor: showInChatSearch ? "rgba(242, 169, 0, 0.16)" : "transparent",
                                    }}
                                >
                                    <SearchIcon />
                                </IconButton>
                            </Tooltip>

                            {isOfficer && isMobile && (
                                <Tooltip title={t("start_chat_with")}>
                                    <IconButton onClick={handleOpenUserList} sx={{ color: "#F2A900" }}>
                                        <PersonAddAltIcon />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>

                        {/* Sticky Pinned Message Banner */}
                        {latestPinned && (
                            <Box
                                onClick={() => handleJumpToMessage(latestPinned.id)}
                                sx={{
                                    px: 2,
                                    py: 0.85,
                                    bgcolor: isDark ? "rgba(242, 169, 0, 0.12)" : "#FFFBEB",
                                    borderBottom: "1px solid",
                                    borderColor: isDark ? "rgba(242, 169, 0, 0.35)" : "rgba(242, 169, 0, 0.55)",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1.2,
                                    cursor: "pointer",
                                    flexShrink: 0,
                                    zIndex: 18,
                                }}
                            >
                                <PushPinIcon sx={{ fontSize: 18, color: isDark ? "#F2A900" : "#B45309", flexShrink: 0 }} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 900,
                                            color: isDark ? "#F2A900" : "#92400E",
                                            display: "block",
                                            lineHeight: 1.1,
                                        }}
                                    >
                                        {t("chat_pinned_banner_label", "Pinned Message")}
                                        {pinnedMessages.length > 1 ? ` (${pinnedMessages.length})` : ""}
                                    </Typography>
                                    <Typography variant="body2" noWrap sx={{ fontSize: "0.84rem", color: "text.primary" }}>
                                        {buildPreviewLabel(latestPinned)}
                                    </Typography>
                                </Box>
                                {pinnedMessages.length > 1 && (
                                    <Button
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setPinnedModalOpen(true);
                                        }}
                                        sx={{ fontWeight: 800, textTransform: "none", flexShrink: 0 }}
                                    >
                                        {t("chat_view_all_pinned", "View all")}
                                    </Button>
                                )}
                            </Box>
                        )}

                        {/* Toggleable In-Chat Search Bar */}
                        {showInChatSearch && (
                            <Box
                                sx={{
                                    px: 1.5,
                                    py: 1,
                                    bgcolor: "background.paper",
                                    borderBottom: "1px solid",
                                    borderColor: "divider",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1,
                                    flexShrink: 0,
                                    zIndex: 19,
                                }}
                            >
                                <TextField
                                    fullWidth
                                    autoFocus
                                    size="small"
                                    placeholder={t("chat_search_messages_placeholder", "Search in this conversation…")}
                                    value={inChatSearchQuery}
                                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <SearchIcon fontSize="small" color="action" />
                                                </InputAdornment>
                                            ),
                                        },
                                    }}
                                    sx={{ "& .MuiOutlinedInput-root": { borderRadius: 4 } }}
                                />
                                {inChatSearchQuery && (
                                    <Chip
                                        label={displayedMessages.length}
                                        size="small"
                                        color="primary"
                                        sx={{ fontWeight: 800, flexShrink: 0 }}
                                    />
                                )}
                                <IconButton
                                    size="small"
                                    onClick={() => {
                                        setShowInChatSearch(false);
                                        setInChatSearchQuery("");
                                    }}
                                >
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}

                        {/* Messages Scroll Area */}
                        <Box
                            ref={messagesContainerRef}
                            onScroll={handleMessagesScroll}
                            sx={{
                                flex: 1,
                                minHeight: 0,
                                px: { xs: 1.2, sm: 2.5 },
                                py: { xs: 1.5, sm: 2 },
                                overflowY: "auto",
                                display: "flex",
                                flexDirection: "column",
                            }}
                        >
                            {loadingMessages ? (
                                <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", flex: 1, p: 4 }}>
                                    <CircularProgress size={36} />
                                </Box>
                            ) : displayedMessages.length === 0 ? (
                                <Box sx={{ textAlign: "center", m: "auto", p: 3 }}>
                                    <Paper
                                        elevation={1}
                                        sx={{
                                            px: 3,
                                            py: 2,
                                            borderRadius: 3,
                                            display: "inline-block",
                                            bgcolor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.88)",
                                        }}
                                    >
                                        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: "text.primary" }}>
                                            {inChatSearchQuery
                                                ? t("chat_no_search_results", "No messages match your search")
                                                : t("chat_no_messages_yet", "No messages here yet")}
                                        </Typography>
                                        {!inChatSearchQuery && (
                                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                                                {t("chat_send_first_message", "Send the first message to start the conversation!")}
                                            </Typography>
                                        )}
                                    </Paper>
                                </Box>
                            ) : (
                                displayedMessages.map((msg, index) => {
                                    const isMine =
                                        String(msg.sender_id).toLowerCase() === currentUserIdStr;

                                    const isMsgDeleted = Boolean(msg.is_deleted);
                                    const isSelectedForAction = selectedMsgForAction?.id === msg.id;
                                    const isHighlighted = highlightedMsgId === msg.id;

                                    const prevMsg = index > 0 ? displayedMessages[index - 1] : null;
                                    const currentDateKey = parseMessageDateKey(msg.created_at);
                                    const prevDateKey = prevMsg ? parseMessageDateKey(prevMsg.created_at) : null;
                                    const showDateSeparator = currentDateKey !== prevDateKey;

                                    const isFirstInGroup =
                                        showDateSeparator ||
                                        !prevMsg ||
                                        String(prevMsg.sender_id || "").toLowerCase() !==
                                        String(msg.sender_id || "").toLowerCase();

                                    const reactionsDict = msg.reactions || {};
                                    const activeReactions = Object.entries(reactionsDict).filter(
                                        ([, uids]) => Array.isArray(uids) && uids.length > 0
                                    );

                                    const msgDate = parseUtcDate(msg.created_at);
                                    const senderColor = getSenderColor(msg.sender_name || msg.sender_id || "m", isDark);
                                    const showSenderAvatar = isGroupRoom && !isMine;
                                    const bubbleRadius = isMine
                                        ? isFirstInGroup
                                            ? "16px 4px 16px 16px"
                                            : "16px"
                                        : isFirstInGroup
                                            ? "4px 16px 16px 16px"
                                            : "16px";

                                    const textToRender =
                                        msg.showTranslated && msg.translatedText ? msg.translatedText : msg.content;
                                    const hasTextContent = Boolean(textToRender && textToRender.trim());
                                    const readers = isMine && !isMsgDeleted ? getMessageReaders(msg) : [];
                                    const isReadByOther = readers.length > 0;
                                    const readTooltip = isReadByOther
                                        ? activeRoom?.room_type === "DIRECT"
                                            ? t("chat_read_status", "Read")
                                            : `${t("chat_read_by_label", "Read by")} ${readers
                                                .slice(0, 4)
                                                .map((r) => r.full_name)
                                                .join(", ")}${readers.length > 4 ? ` (+${readers.length - 4})` : ""}`
                                        : t("chat_sent_status", "Sent");

                                    return (
                                        <React.Fragment key={msg.id}>
                                            {showDateSeparator && (
                                                <Box sx={{ display: "flex", justifyContent: "center", my: 1.8 }}>
                                                    <Chip
                                                        label={getDateSeparatorLabel(msg.created_at)}
                                                        size="small"
                                                        sx={{
                                                            bgcolor: isDark
                                                                ? "rgba(27, 36, 48, 0.92)"
                                                                : "rgba(255, 255, 255, 0.92)",
                                                            color: isDark ? "#E2E8F0" : "#002F6C",
                                                            fontWeight: 800,
                                                            fontSize: "0.72rem",
                                                            px: 1,
                                                            height: 24,
                                                            boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
                                                        }}
                                                    />
                                                </Box>
                                            )}

                                            <Box
                                                ref={(el: HTMLDivElement | null) => {
                                                    msgRefs.current[msg.id] = el;
                                                }}
                                                sx={{
                                                    display: "flex",
                                                    flexDirection: "row",
                                                    justifyContent: isMine ? "flex-end" : "flex-start",
                                                    alignItems: "flex-start",
                                                    gap: 0.8,
                                                    mt: isFirstInGroup ? 1.1 : 0.35,
                                                    mb: activeReactions.length > 0 ? 0.5 : 0,
                                                    position: "relative",
                                                    zIndex: isSelectedForAction ? 40 : 1,
                                                }}
                                            >
                                                {showSenderAvatar && (
                                                    <Box sx={{ width: 28, flexShrink: 0, pt: 0.2 }}>
                                                        {isFirstInGroup && (
                                                            <Avatar
                                                                sx={{
                                                                    width: 28,
                                                                    height: 28,
                                                                    bgcolor: senderColor,
                                                                    fontSize: "0.68rem",
                                                                    fontWeight: 900,
                                                                    color: "#FFFFFF",
                                                                }}
                                                            >
                                                                {getInitials(msg.sender_name)}
                                                            </Avatar>
                                                        )}
                                                    </Box>
                                                )}

                                                <Box
                                                    sx={{
                                                        position: "relative",
                                                        maxWidth: { xs: "84%", sm: "70%", lg: "60%" },
                                                    }}
                                                >
                                                    {/* ABOVE BUBBLE: EMOJI REACTIONS BAR */}
                                                    {isSelectedForAction && !isMsgDeleted && (
                                                        <Paper
                                                            elevation={6}
                                                            sx={{
                                                                position: "absolute",
                                                                top: index === 0 ? "auto" : -48,
                                                                bottom: index === 0 ? "calc(100% + 4px)" : "auto",
                                                                right: isMine ? 0 : "auto",
                                                                left: isMine ? "auto" : 0,
                                                                zIndex: 50,
                                                                bgcolor: "background.paper",
                                                                borderRadius: "24px",
                                                                px: 1,
                                                                py: 0.4,
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: 0.3,
                                                                border: "1.5px solid",
                                                                borderColor: isDark ? "#F2A900" : "primary.main",
                                                                boxShadow: "0 10px 28px rgba(0,0,0,0.22)",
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
                                                                        "&:hover": { transform: "scale(1.28)" },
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
                                                                sx={{ p: 0.4, ml: 0.3, color: "text.secondary" }}
                                                            >
                                                                <CloseIcon fontSize="small" />
                                                            </IconButton>
                                                        </Paper>
                                                    )}

                                                    {/* Message Bubble */}
                                                    <Paper
                                                        elevation={isHighlighted ? 8 : 1}
                                                        onClick={() => {
                                                            if (!isMsgDeleted) {
                                                                setSelectedMsgForAction(isSelectedForAction ? null : msg);
                                                            }
                                                        }}
                                                        sx={{
                                                            px: 1.5,
                                                            py: 1,
                                                            borderRadius: bubbleRadius,
                                                            bgcolor: isMsgDeleted
                                                                ? isDark
                                                                    ? "rgba(255,255,255,0.06)"
                                                                    : "rgba(0,0,0,0.06)"
                                                                : isMine
                                                                    ? isDark
                                                                        ? "#1B4980"
                                                                        : "#002F6C"
                                                                    : "background.paper",
                                                            color: isMsgDeleted
                                                                ? "text.disabled"
                                                                : isMine
                                                                    ? "#FFFFFF"
                                                                    : "text.primary",
                                                            border: isHighlighted
                                                                ? "2px solid #F2A900"
                                                                : isSelectedForAction
                                                                    ? "1.5px solid #F2A900"
                                                                    : "1px solid",
                                                            borderColor: isHighlighted || isSelectedForAction
                                                                ? "#F2A900"
                                                                : isMine || isMsgDeleted
                                                                    ? "transparent"
                                                                    : isDark
                                                                        ? "rgba(255,255,255,0.08)"
                                                                        : "rgba(0,0,0,0.06)",
                                                            boxShadow: isHighlighted
                                                                ? "0 0 0 4px rgba(242, 169, 0, 0.25)"
                                                                : "0 1px 2px rgba(0,0,0,0.1)",
                                                            cursor: !isMsgDeleted ? "pointer" : "default",
                                                            transition: "all 0.2s ease",
                                                        }}
                                                    >
                                                        {/* Sender Header */}
                                                        {!isMine && isGroupRoom && isFirstInGroup && (
                                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.7, mb: 0.35, flexWrap: "wrap" }}>
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{
                                                                        fontWeight: 900,
                                                                        color: senderColor,
                                                                        fontSize: "0.78rem",
                                                                        lineHeight: 1.2,
                                                                    }}
                                                                >
                                                                    {msg.sender_name}
                                                                </Typography>
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{
                                                                        color: "text.secondary",
                                                                        fontSize: "0.64rem",
                                                                        fontWeight: 700,
                                                                        opacity: 0.85,
                                                                    }}
                                                                >
                                                                    {msg.sender_role.replace(/_/g, " ")}
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {/* Pinned Indicator Tag */}
                                                        {msg.is_pinned && !isMsgDeleted && (
                                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.4, mb: 0.4 }}>
                                                                <PushPinIcon sx={{ fontSize: 13, color: isMine ? "#F2A900" : "#B45309" }} />
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{
                                                                        fontSize: "0.68rem",
                                                                        fontWeight: 800,
                                                                        color: isMine ? "#F2A900" : "#B45309",
                                                                    }}
                                                                >
                                                                    {t("chat_pinned_tag", "Pinned")}
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {/* Clickable Quoted Reply Snippet */}
                                                        {msg.reply_snippet && !isMsgDeleted && (
                                                            <Box
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleJumpToMessage(msg.reply_to_id);
                                                                }}
                                                                sx={{
                                                                    mb: 0.8,
                                                                    px: 1.1,
                                                                    py: 0.7,
                                                                    borderRadius: 1.8,
                                                                    bgcolor: isMine
                                                                        ? "rgba(255,255,255,0.12)"
                                                                        : isDark
                                                                            ? "rgba(255,255,255,0.06)"
                                                                            : "rgba(0,47,108,0.06)",
                                                                    borderLeft: "4px solid",
                                                                    borderLeftColor: isMine ? "#F2A900" : senderColor,
                                                                    cursor: msg.reply_to_id ? "pointer" : "default",
                                                                }}
                                                            >
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{
                                                                        fontWeight: 800,
                                                                        display: "block",
                                                                        color: isMine ? "#F2A900" : senderColor,
                                                                        fontSize: "0.7rem",
                                                                    }}
                                                                >
                                                                    {t("chat_reply_preview_label", "Quoted message")}
                                                                </Typography>
                                                                <Typography
                                                                    variant="body2"
                                                                    noWrap
                                                                    sx={{ opacity: 0.88, fontSize: "0.82rem" }}
                                                                >
                                                                    {msg.reply_snippet}
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {/* Cloudinary Image Attachment */}
                                                        {!isMsgDeleted && msg.attachment_url && msg.attachment_type === "image" && (
                                                            <Box
                                                                component="img"
                                                                src={msg.attachment_url}
                                                                alt={msg.attachment_name || "Attachment"}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setLightboxImage({
                                                                        url: msg.attachment_url || "",
                                                                        name: msg.attachment_name || "photo",
                                                                    });
                                                                }}
                                                                sx={{
                                                                    display: "block",
                                                                    maxWidth: { xs: 230, sm: 290 },
                                                                    maxHeight: 280,
                                                                    width: "100%",
                                                                    objectFit: "cover",
                                                                    borderRadius: 2,
                                                                    mb: hasTextContent ? 0.9 : 0.4,
                                                                    cursor: "zoom-in",
                                                                    border: "1px solid rgba(0,0,0,0.08)",
                                                                }}
                                                            />
                                                        )}

                                                        {/* Cloudinary Document / File Attachment */}
                                                        {!isMsgDeleted && msg.attachment_url && msg.attachment_type !== "image" && (
                                                            <Box
                                                                component="a"
                                                                href={msg.attachment_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => e.stopPropagation()}
                                                                sx={{
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    gap: 1.2,
                                                                    p: 1.1,
                                                                    mb: hasTextContent ? 0.9 : 0.4,
                                                                    borderRadius: 2,
                                                                    textDecoration: "none",
                                                                    bgcolor: isMine
                                                                        ? "rgba(255,255,255,0.14)"
                                                                        : isDark
                                                                            ? "rgba(255,255,255,0.07)"
                                                                            : "rgba(0,47,108,0.06)",
                                                                    color: isMine ? "#FFFFFF" : "text.primary",
                                                                    minWidth: 200,
                                                                }}
                                                            >
                                                                {msg.attachment_type === "pdf" ? (
                                                                    <PictureAsPdfIcon sx={{ fontSize: 32, color: isMine ? "#F2A900" : "#D32F2F" }} />
                                                                ) : (
                                                                    <InsertDriveFileIcon sx={{ fontSize: 32, color: isMine ? "#F2A900" : "primary.main" }} />
                                                                )}
                                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                                    <Typography variant="body2" noWrap sx={{ fontWeight: 800 }}>
                                                                        {msg.attachment_name || "Attachment"}
                                                                    </Typography>
                                                                    {msg.attachment_size ? (
                                                                        <Typography variant="caption" sx={{ opacity: 0.78 }}>
                                                                            {formatFileSize(msg.attachment_size)}
                                                                        </Typography>
                                                                    ) : null}
                                                                </Box>
                                                                <DownloadIcon fontSize="small" sx={{ opacity: 0.85 }} />
                                                            </Box>
                                                        )}

                                                        {isMsgDeleted ? (
                                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.7, py: 0.2 }}>
                                                                <BlockIcon sx={{ fontSize: 16, color: "text.disabled" }} />
                                                                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
                                                                    {t("chat_message_deleted", "This message was deleted")}
                                                                </Typography>
                                                            </Box>
                                                        ) : hasTextContent ? (
                                                            <Typography
                                                                variant="body1"
                                                                sx={{
                                                                    fontSize: "1rem",
                                                                    lineHeight: 1.45,
                                                                    wordBreak: "break-word",
                                                                    whiteSpace: "pre-wrap",
                                                                }}
                                                            >
                                                                {highlightText(textToRender, inChatSearchQuery)}
                                                            </Typography>
                                                        ) : null}

                                                        {/* Footer Row: Translate Icon + Edited + Time + Read Receipts ✓/✓✓ */}
                                                        <Box
                                                            sx={{
                                                                display: "flex",
                                                                alignItems: "center",
                                                                justifyContent: "flex-end",
                                                                gap: 0.55,
                                                                mt: 0.3,
                                                            }}
                                                        >
                                                            {!isMsgDeleted && !isMine && hasTextContent && (
                                                                <Tooltip
                                                                    title={
                                                                        msg.showTranslated
                                                                            ? t("chat_show_original", "Show original")
                                                                            : t("chat_translate_btn", "Translate")
                                                                    }
                                                                >
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={async (e) => {
                                                                            e.stopPropagation();
                                                                            if (msg.showTranslated) {
                                                                                setMessages((prev) =>
                                                                                    prev.map((m) =>
                                                                                        m.id === msg.id ? { ...m, showTranslated: false } : m
                                                                                    )
                                                                                );
                                                                            } else if (msg.translatedText) {
                                                                                setMessages((prev) =>
                                                                                    prev.map((m) =>
                                                                                        m.id === msg.id ? { ...m, showTranslated: true } : m
                                                                                    )
                                                                                );
                                                                            } else {
                                                                                setMessages((prev) =>
                                                                                    prev.map((m) =>
                                                                                        m.id === msg.id ? { ...m, isTranslating: true } : m
                                                                                    )
                                                                                );
                                                                                const tText = await translateText(msg.content, i18n.language);

                                                                                if (tText.trim().toLowerCase() === msg.content.trim().toLowerCase()) {
                                                                                    alert(t("chat_already_in_language", "Message is already in this language."));
                                                                                    setMessages((prev) =>
                                                                                        prev.map((m) =>
                                                                                            m.id === msg.id ? { ...m, isTranslating: false } : m
                                                                                        )
                                                                                    );
                                                                                    return;
                                                                                }

                                                                                setMessages((prev) =>
                                                                                    prev.map((m) =>
                                                                                        m.id === msg.id
                                                                                            ? {
                                                                                                ...m,
                                                                                                translatedText: tText,
                                                                                                showTranslated: true,
                                                                                                isTranslating: false,
                                                                                            }
                                                                                            : m
                                                                                    )
                                                                                );
                                                                            }
                                                                        }}
                                                                        sx={{
                                                                            p: 0.45,
                                                                            mr: "auto",
                                                                            borderRadius: 1.5,
                                                                            bgcolor: msg.showTranslated ? "primary.main" : "transparent",
                                                                            color: msg.showTranslated ? "#FFFFFF" : "primary.main",
                                                                            boxShadow: msg.showTranslated ? 1 : 0,
                                                                            transition: "all 0.15s ease",
                                                                            "&:hover": {
                                                                                bgcolor: msg.showTranslated ? "primary.dark" : "action.hover",
                                                                            },
                                                                        }}
                                                                    >
                                                                        {msg.isTranslating ? (
                                                                            <CircularProgress size={13} color="inherit" />
                                                                        ) : (
                                                                            <TranslateIcon sx={{ fontSize: 15 }} />
                                                                        )}
                                                                    </IconButton>
                                                                </Tooltip>
                                                            )}

                                                            {msg.is_edited && !isMsgDeleted && (
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{
                                                                        fontSize: "0.66rem",
                                                                        color: isMine ? "rgba(255,255,255,0.72)" : "text.secondary",
                                                                        fontStyle: "italic",
                                                                    }}
                                                                >
                                                                    ({t("chat_edited_badge", "edited")})
                                                                </Typography>
                                                            )}

                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    fontSize: "0.68rem",
                                                                    color: isMine ? "rgba(255,255,255,0.78)" : "text.secondary",
                                                                    lineHeight: 1,
                                                                }}
                                                            >
                                                                {msgDate.toLocaleTimeString(activeLocale, {
                                                                    hour: "2-digit",
                                                                    minute: "2-digit",
                                                                })}
                                                            </Typography>

                                                            {isMine && !isMsgDeleted && (
                                                                <Tooltip title={readTooltip}>
                                                                    <Box sx={{ display: "inline-flex", alignItems: "center" }}>
                                                                        {isReadByOther ? (
                                                                            <DoneAllIcon sx={{ fontSize: 15, color: "#38BDF8" }} />
                                                                        ) : (
                                                                            <DoneIcon sx={{ fontSize: 14, color: "rgba(255,255,255,0.68)" }} />
                                                                        )}
                                                                    </Box>
                                                                </Tooltip>
                                                            )}
                                                        </Box>
                                                    </Paper>

                                                    {/* BELOW BUBBLE: REPLY, COPY, PIN, EDIT & DELETE */}
                                                    {isSelectedForAction && !isMsgDeleted && (
                                                        <Paper
                                                            elevation={6}
                                                            sx={{
                                                                position: "absolute",
                                                                bottom: -46,
                                                                right: isMine ? 0 : "auto",
                                                                left: isMine ? "auto" : 0,
                                                                zIndex: 50,
                                                                bgcolor: "background.paper",
                                                                borderRadius: "16px",
                                                                px: 0.7,
                                                                py: 0.35,
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: 0.2,
                                                                border: "1px solid",
                                                                borderColor: "divider",
                                                                boxShadow: "0 10px 28px rgba(0,0,0,0.22)",
                                                                whiteSpace: "nowrap",
                                                                maxWidth: "92vw",
                                                                overflowX: "auto",
                                                            }}
                                                        >
                                                            <Button
                                                                size="small"
                                                                startIcon={<ReplyIcon fontSize="small" />}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setReplyingToMsg(msg);
                                                                    setSelectedMsgForAction(null);
                                                                    composerInputRef.current?.focus();
                                                                }}
                                                                sx={{ fontWeight: 800, fontSize: "0.73rem", textTransform: "none", py: 0.25, px: 0.8 }}
                                                            >
                                                                {t("chat_reply_action", "Reply")}
                                                            </Button>

                                                            <Button
                                                                size="small"
                                                                startIcon={<ContentCopyIcon fontSize="small" />}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    void handleCopyMessage(msg);
                                                                }}
                                                                sx={{ fontWeight: 800, fontSize: "0.73rem", textTransform: "none", py: 0.25, px: 0.8 }}
                                                            >
                                                                {t("chat_copy_action", "Copy")}
                                                            </Button>

                                                            {canPinInActiveRoom && (
                                                                <Button
                                                                    size="small"
                                                                    startIcon={<PushPinIcon fontSize="small" />}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        void handleTogglePin(msg);
                                                                    }}
                                                                    sx={{ fontWeight: 800, fontSize: "0.73rem", textTransform: "none", py: 0.25, px: 0.8 }}
                                                                >
                                                                    {msg.is_pinned ? t("chat_unpin_action", "Unpin") : t("chat_pin_action", "Pin")}
                                                                </Button>
                                                            )}

                                                            {String(msg.sender_id).toLowerCase() === currentUserIdStr && hasTextContent && (
                                                                <Button
                                                                    size="small"
                                                                    startIcon={<EditIcon fontSize="small" />}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleOpenEditModal();
                                                                    }}
                                                                    sx={{ fontWeight: 800, fontSize: "0.73rem", textTransform: "none", py: 0.25, px: 0.8 }}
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
                                                                    sx={{ fontWeight: 800, fontSize: "0.73rem", textTransform: "none", py: 0.25, px: 0.8 }}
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
                                                                gap: 0.5,
                                                                mt: isSelectedForAction ? 4.2 : 0.4,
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
                                                                            height: 22,
                                                                            fontSize: "0.74rem",
                                                                            fontWeight: 800,
                                                                            cursor: "pointer",
                                                                            bgcolor: isMyReaction
                                                                                ? isDark
                                                                                    ? "rgba(242, 169, 0, 0.28)"
                                                                                    : "rgba(0, 47, 108, 0.12)"
                                                                                : "background.paper",
                                                                            border: "1px solid",
                                                                            borderColor: isMyReaction ? "#F2A900" : "divider",
                                                                            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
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

                            {/* Live Typing Indicator Pill */}
                            {typingLabel && (
                                <Box sx={{ display: "flex", alignItems: "center", mt: 1, pl: isGroupRoom ? 4.5 : 0.5 }}>
                                    <Chip
                                        label={typingLabel}
                                        size="small"
                                        sx={{
                                            bgcolor: isDark ? "rgba(242, 169, 0, 0.18)" : "rgba(0, 47, 108, 0.1)",
                                            color: isDark ? "#F2A900" : "#002F6C",
                                            fontWeight: 800,
                                            fontStyle: "italic",
                                            fontSize: "0.76rem",
                                        }}
                                    />
                                </Box>
                            )}

                            <div ref={messagesEndRef} />
                        </Box>

                        {/* Floating Scroll-to-Bottom Button */}
                        {isScrolledUp && (
                            <Box
                                sx={{
                                    position: "absolute",
                                    right: { xs: 14, sm: 22 },
                                    bottom: replyingToMsg || pendingFile ? 148 : 82,
                                    zIndex: 22,
                                }}
                            >
                                <Badge
                                    badgeContent={unreadBelowCount}
                                    color="error"
                                    overlap="circular"
                                    sx={{ "& .MuiBadge-badge": { fontWeight: 900 } }}
                                >
                                    <Fab
                                        size="small"
                                        onClick={() => scrollToBottom("smooth")}
                                        sx={{
                                            bgcolor: "background.paper",
                                            color: isDark ? "#F2A900" : "#002F6C",
                                            boxShadow: 4,
                                            "&:hover": { bgcolor: isDark ? "#2A3441" : "#F1F5F9" },
                                        }}
                                    >
                                        <KeyboardArrowDownIcon />
                                    </Fab>
                                </Badge>
                            </Box>
                        )}

                        {/* Pending Attachment Preview Bar */}
                        {pendingFile && (
                            <Box
                                sx={{
                                    px: 2,
                                    py: 1,
                                    bgcolor: isDark ? "#1B2430" : "#F8FAFC",
                                    borderTop: "1px solid",
                                    borderColor: "divider",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1.5,
                                    flexShrink: 0,
                                }}
                            >
                                {pendingPreviewUrl ? (
                                    <Box
                                        component="img"
                                        src={pendingPreviewUrl}
                                        alt={pendingFile.name}
                                        sx={{
                                            width: 48,
                                            height: 48,
                                            borderRadius: 2,
                                            objectFit: "cover",
                                            border: "1px solid",
                                            borderColor: "divider",
                                        }}
                                    />
                                ) : (
                                    <InsertDriveFileIcon color="primary" sx={{ fontSize: 34 }} />
                                )}
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="body2" noWrap sx={{ fontWeight: 800 }}>
                                        {pendingFile.name}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {formatFileSize(pendingFile.size)} • {t("chat_ready_to_send", "Add optional caption and press send")}
                                    </Typography>
                                </Box>
                                <IconButton size="small" onClick={clearPendingAttachment} disabled={uploadingAttachment}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}

                        {/* Reply Preview Bar */}
                        {replyingToMsg && (
                            <Box
                                sx={{
                                    px: 2,
                                    py: 0.9,
                                    bgcolor: isDark ? "#1B2430" : "#F8FAFC",
                                    borderTop: "1px solid",
                                    borderColor: "divider",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    flexShrink: 0,
                                }}
                            >
                                <Box
                                    sx={{
                                        borderLeft: "4px solid #F2A900",
                                        pl: 1.4,
                                        minWidth: 0,
                                        flex: 1,
                                    }}
                                >
                                    <Typography
                                        variant="caption"
                                        sx={{ fontWeight: 900, color: isDark ? "#F2A900" : "#002F6C", display: "block" }}
                                    >
                                        {replyingToMsg.sender_name}
                                    </Typography>
                                    <Typography variant="body2" noWrap sx={{ fontSize: "0.84rem", opacity: 0.85 }}>
                                        {buildPreviewLabel(replyingToMsg)}
                                    </Typography>
                                </Box>
                                <IconButton size="small" onClick={() => setReplyingToMsg(null)}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}

                        {/* Modern Pill Message Composer */}
                        <Box
                            component="form"
                            onSubmit={handleSendMessage}
                            sx={{
                                px: { xs: 1, sm: 1.8 },
                                py: { xs: 0.9, sm: 1.2 },
                                bgcolor: isDark ? "#141C26" : "#E8EEF5",
                                borderTop: "1px solid",
                                borderColor: "divider",
                                display: "flex",
                                gap: 1,
                                alignItems: "flex-end",
                                flexShrink: 0,
                            }}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                                style={{ display: "none" }}
                                onChange={handleFileSelected}
                            />

                            <Paper
                                elevation={1}
                                sx={{
                                    flex: 1,
                                    display: "flex",
                                    alignItems: "flex-end",
                                    borderRadius: "26px",
                                    px: 0.6,
                                    py: 0.3,
                                    bgcolor: "background.paper",
                                    border: "1px solid",
                                    borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
                                }}
                            >
                                <IconButton
                                    onClick={(e) => setEmojiAnchorEl(e.currentTarget)}
                                    sx={{ color: "text.secondary", mb: 0.3 }}
                                >
                                    <SentimentSatisfiedAltIcon />
                                </IconButton>

                                <Tooltip title={t("chat_attach_file", "Attach photo or file")}>
                                    <IconButton
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={uploadingAttachment}
                                        sx={{ color: pendingFile ? "#F2A900" : "text.secondary", mb: 0.3 }}
                                    >
                                        <AttachFileIcon />
                                    </IconButton>
                                </Tooltip>

                                <TextField
                                    fullWidth
                                    multiline
                                    maxRows={4}
                                    inputRef={composerInputRef}
                                    variant="standard"
                                    placeholder={
                                        pendingFile
                                            ? t("chat_caption_placeholder", "Add a caption…")
                                            : t("type_message_placeholder")
                                    }
                                    value={messageInput}
                                    onChange={(e) => handleComposerChange(e.target.value)}
                                    onKeyDown={handleComposerKeyDown}
                                    slotProps={{ input: { disableUnderline: true } }}
                                    sx={{
                                        px: 0.6,
                                        py: 0.9,
                                        "& .MuiInputBase-input": {
                                            fontSize: "1rem",
                                            lineHeight: 1.35,
                                        },
                                    }}
                                />
                            </Paper>

                            <IconButton
                                type="submit"
                                disabled={uploadingAttachment || (!messageInput.trim() && !pendingFile)}
                                sx={{
                                    width: 48,
                                    height: 48,
                                    flexShrink: 0,
                                    borderRadius: "50%",
                                    bgcolor: isDark ? "#F2A900" : "#002F6C",
                                    color: isDark ? "#002F6C" : "#FFFFFF",
                                    boxShadow: "0 4px 12px rgba(0,47,108,0.28)",
                                    "&:hover": { bgcolor: isDark ? "#D99800" : "#001f4d" },
                                    "&.Mui-disabled": {
                                        bgcolor: "action.disabledBackground",
                                        color: "action.disabled",
                                    },
                                }}
                            >
                                {uploadingAttachment ? (
                                    <CircularProgress size={22} color="inherit" />
                                ) : (
                                    <SendIcon fontSize="small" />
                                )}
                            </IconButton>
                        </Box>

                        {/* Composer Quick Emoji Picker Popover */}
                        <Popover
                            open={Boolean(emojiAnchorEl)}
                            anchorEl={emojiAnchorEl}
                            onClose={() => setEmojiAnchorEl(null)}
                            anchorOrigin={{ vertical: "top", horizontal: "left" }}
                            transformOrigin={{ vertical: "bottom", horizontal: "left" }}
                            sx={{ zIndex: 1400 }}
                        >
                            <Box
                                sx={{
                                    p: 1.2,
                                    display: "grid",
                                    gridTemplateColumns: "repeat(6, 1fr)",
                                    gap: 0.4,
                                    maxWidth: 260,
                                }}
                            >
                                {COMPOSER_EMOJIS.map((emoji) => (
                                    <IconButton
                                        key={emoji}
                                        size="small"
                                        onClick={() => {
                                            handleComposerChange(`${messageInput}${emoji}`);
                                            composerInputRef.current?.focus();
                                        }}
                                        sx={{ fontSize: "1.35rem", borderRadius: 2 }}
                                    >
                                        {emoji}
                                    </IconButton>
                                ))}
                            </Box>
                        </Popover>
                    </Box>
                )}
            </Paper>

            {/* Modal: Pinned Messages List */}
            <Dialog
                open={pinnedModalOpen}
                onClose={() => setPinnedModalOpen(false)}
                maxWidth="sm"
                fullWidth
                sx={{ "& .MuiDialog-paper": { m: 2, borderRadius: 3 } }}
            >
                <DialogTitle sx={{ fontWeight: 900, display: "flex", alignItems: "center", gap: 1 }}>
                    <PushPinIcon sx={{ color: "#F2A900" }} />
                    {t("chat_pinned_messages_title", "Pinned Messages")} ({pinnedMessages.length})
                </DialogTitle>
                <DialogContent dividers>
                    {pinnedMessages.length === 0 ? (
                        <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", py: 3 }}>
                            {t("chat_no_pinned_messages", "No pinned messages in this chat.")}
                        </Typography>
                    ) : (
                        <Stack spacing={1.5}>
                            {pinnedMessages.map((pm) => (
                                <Paper
                                    key={pm.id}
                                    variant="outlined"
                                    sx={{ p: 1.5, borderRadius: 2.5, borderLeft: "4px solid #F2A900" }}
                                >
                                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography variant="caption" sx={{ fontWeight: 900, color: "primary.main" }}>
                                                {pm.sender_name}
                                            </Typography>
                                            <Typography variant="body2" sx={{ mt: 0.3, wordBreak: "break-word" }}>
                                                {buildPreviewLabel(pm)}
                                            </Typography>
                                            {pm.pinned_by_name && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                                                    {t("chat_pinned_by_label", "Pinned by")} {pm.pinned_by_name}
                                                </Typography>
                                            )}
                                        </Box>
                                        <Stack direction="row" spacing={0.5}>
                                            <Button size="small" onClick={() => handleJumpToMessage(pm.id)} sx={{ fontWeight: 800, textTransform: "none" }}>
                                                {t("chat_jump_btn", "View")}
                                            </Button>
                                            {canPinInActiveRoom && (
                                                <Button size="small" color="warning" onClick={() => void handleTogglePin(pm)} sx={{ fontWeight: 800, textTransform: "none" }}>
                                                    {t("chat_unpin_action", "Unpin")}
                                                </Button>
                                            )}
                                        </Stack>
                                    </Stack>
                                </Paper>
                            ))}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setPinnedModalOpen(false)} variant="contained" sx={{ fontWeight: 800 }}>
                        {t("close_btn", "Close")}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Modal: Image Lightbox Preview */}
            <Dialog
                open={Boolean(lightboxImage)}
                onClose={() => setLightboxImage(null)}
                maxWidth="md"
                fullWidth
                sx={{ "& .MuiDialog-paper": { bgcolor: "#0B1120", color: "#FFFFFF", borderRadius: 3, m: 1.5 } }}
            >
                <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", py: 1.2 }}>
                    <Typography variant="subtitle1" noWrap sx={{ fontWeight: 800 }}>
                        {lightboxImage?.name}
                    </Typography>
                    <Stack direction="row" spacing={0.5}>
                        {lightboxImage && (
                            <IconButton
                                component="a"
                                href={lightboxImage.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{ color: "#F2A900" }}
                            >
                                <DownloadIcon />
                            </IconButton>
                        )}
                        <IconButton onClick={() => setLightboxImage(null)} sx={{ color: "#FFFFFF" }}>
                            <CloseIcon />
                        </IconButton>
                    </Stack>
                </DialogTitle>
                <DialogContent sx={{ display: "flex", justifyContent: "center", alignItems: "center", p: 1.5 }}>
                    {lightboxImage && (
                        <Box
                            component="img"
                            src={lightboxImage.url}
                            alt={lightboxImage.name}
                            sx={{ maxWidth: "100%", maxHeight: "75vh", objectFit: "contain", borderRadius: 2 }}
                        />
                    )}
                </DialogContent>
            </Dialog>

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
                        {members.map((member) => {
                            const isOnline = onlineUserIds.includes(String(member.id).toLowerCase());
                            return (
                                <ListItemButton
                                    key={member.id}
                                    onClick={() => handleStartDirectChat(member.id)}
                                    sx={{ borderRadius: 2, mb: 0.5 }}
                                >
                                    <ListItemIcon>
                                        <Badge
                                            overlap="circular"
                                            variant="dot"
                                            invisible={!isOnline}
                                            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                                            sx={{
                                                "& .MuiBadge-badge": {
                                                    bgcolor: "#10B981",
                                                    width: 10,
                                                    height: 10,
                                                    borderRadius: "50%",
                                                    border: "2px solid white",
                                                },
                                            }}
                                        >
                                            <PersonIcon color="primary" />
                                        </Badge>
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={<Typography sx={{ fontWeight: 700 }}>{member.full_name}</Typography>}
                                        secondary={isOnline ? `${member.role} • Online` : member.role}
                                    />
                                </ListItemButton>
                            );
                        })}
                    </List>
                </DialogContent>
            </Dialog>

            {/* Toast Notification */}
            <Snackbar
                open={Boolean(toastMsg)}
                autoHideDuration={2000}
                onClose={() => setToastMsg(null)}
                message={toastMsg}
                anchorOrigin={{ vertical: "top", horizontal: "center" }}
            />
        </Container>
    );
};