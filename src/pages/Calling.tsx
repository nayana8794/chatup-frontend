// chatup/frontend/src/pages/Calling.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    Box,
    Typography,
    IconButton,
    Avatar,
    Stack,
    Chip,
    Paper,
    Button,
    Alert,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    MenuItem,
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
    CircularProgress,
    Drawer,
    Divider,
    Tooltip,
    Snackbar,
    LinearProgress,
    keyframes,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import CallEndIcon from "@mui/icons-material/CallEnd";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import PhoneInTalkIcon from "@mui/icons-material/PhoneInTalk";
import PhoneIcon from "@mui/icons-material/Phone";
import GroupAddIcon from "@mui/icons-material/GroupAdd";
import GroupsIcon from "@mui/icons-material/Groups";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PanToolIcon from "@mui/icons-material/PanTool";
import PanToolOutlinedIcon from "@mui/icons-material/PanToolOutlined";
import PeopleIcon from "@mui/icons-material/People";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import MeetingRoomIcon from "@mui/icons-material/MeetingRoom";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PresentToAllIcon from "@mui/icons-material/PresentToAll";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import GridViewIcon from "@mui/icons-material/GridView";
import PushPinIcon from "@mui/icons-material/PushPin";
import CloseIcon from "@mui/icons-material/Close";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/useRealtime";
import {
    stopRingtone,
    startOutgoingRingback,
    stopOutgoingRingback,
    playCallConnectedChime,
} from "../utils/sound";
import apiClient from "../api/client";
import { SECURE_WS_URL } from "../config";
import { MemberPickerBox, type DirectoryMember } from "../components/MemberPickerBox";
import { AppPermissionsModal } from "../components/AppPermissionsModal";

interface RemoteParticipant {
    peerId: string;
    peerName: string;
    peerRole: string;
    stream: MediaStream;
    audioMuted: boolean;
    videoEnabled: boolean;
    isScreenSharing?: boolean;
    isHost?: boolean;
}

interface FloatingEmoji {
    id: number;
    emoji: string;
    left: number;
}

interface ScreenShareRequestItem {
    requesterId: string;
    requesterName: string;
}

type AudioElWithSink = HTMLAudioElement & {
    setSinkId?: (sinkId: string) => Promise<void>;
};

const pulseRing = keyframes`
  0% { transform: scale(0.95); opacity: 0.8; box-shadow: 0 0 0 0 rgba(242, 169, 0, 0.45); }
  70% { transform: scale(1.15); opacity: 0.2; box-shadow: 0 0 0 28px rgba(242, 169, 0, 0); }
  100% { transform: scale(0.95); opacity: 0.8; box-shadow: 0 0 0 0 rgba(242, 169, 0, 0); }
`;

const DEFAULT_RTC_CONFIG: RTCConfiguration = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun.cloudflare.com:3478" },
        {
            urls: [
                "turn:openrelay.metered.ca:80",
                "turn:openrelay.metered.ca:80?transport=tcp",
                "turn:openrelay.metered.ca:443",
                "turn:openrelay.metered.ca:443?transport=tcp",
                "turns:openrelay.metered.ca:443?transport=tcp",
            ],
            username: "openrelayproject",
            credential: "openrelayproject",
        },
    ],
    iceCandidatePoolSize: 10,
    iceTransportPolicy: "all",
};

const OFFICER_ROLES = [
    "SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT",
    "SECRETARY", "VICE_SECRETARY", "PLANNER", "VICE_PLANNER",
];

const formatDuration = (totalSeconds: number): string => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    return `${pad(minutes)}:${pad(seconds)}`;
};

const getSmartGridLayout = (
    totalTiles: number,
    isMobile: boolean
): { columns: string; rows: string; singleCentered?: boolean } => {
    if (totalTiles <= 1) {
        return { columns: "1fr", rows: "1fr", singleCentered: true };
    }
    if (totalTiles === 2) {
        return isMobile
            ? { columns: "1fr", rows: "repeat(2, minmax(0, 1fr))" }
            : { columns: "repeat(2, minmax(0, 1fr))", rows: "minmax(0, 1fr)" };
    }
    if (totalTiles <= 4) {
        return {
            columns: "repeat(2, minmax(0, 1fr))",
            rows: "repeat(2, minmax(0, 1fr))",
        };
    }
    if (totalTiles <= 6) {
        return isMobile
            ? { columns: "repeat(2, minmax(0, 1fr))", rows: "repeat(3, minmax(0, 1fr))" }
            : { columns: "repeat(3, minmax(0, 1fr))", rows: "repeat(2, minmax(0, 1fr))" };
    }
    if (totalTiles <= 9) {
        return isMobile
            ? { columns: "repeat(2, minmax(0, 1fr))", rows: "auto" }
            : { columns: "repeat(3, minmax(0, 1fr))", rows: "repeat(3, minmax(0, 1fr))" };
    }
    return isMobile
        ? { columns: "repeat(2, minmax(0, 1fr))", rows: "auto" }
        : { columns: "repeat(4, minmax(0, 1fr))", rows: "auto" };
};

const ParticipantVideoTile: React.FC<{
    peerName: string;
    peerRole: string;
    stream: MediaStream | null;
    isAudioMuted: boolean;
    isVideoEnabled: boolean;
    isLocal?: boolean;
    hasHandRaised?: boolean;
    isScreenShare?: boolean;
    isHostBadge?: boolean;
    isSpeaking?: boolean;
    isPinned?: boolean;
    onTogglePin?: () => void;
    compact?: boolean;
    callType?: "video" | "audio";
    audioUnlockTick?: number;
    selectedSpeakerId?: string;
    onAudioAutoplayBlocked?: () => void;
}> = ({
    peerName,
    peerRole,
    stream,
    isAudioMuted,
    isVideoEnabled,
    isLocal = false,
    hasHandRaised = false,
    isScreenShare = false,
    isHostBadge = false,
    isSpeaking = false,
    isPinned = false,
    onTogglePin,
    compact = false,
    callType = "video",
    audioUnlockTick = 0,
    selectedSpeakerId = "",
    onAudioAutoplayBlocked,
}) => {
        const { t } = useTranslation();
        const videoRef = useRef<HTMLVideoElement>(null);
        const audioRef = useRef<HTMLAudioElement>(null);
        const [, setTrackTick] = useState(0);

        const hasLiveVideoTrack = Boolean(
            stream &&
            stream.getVideoTracks().length > 0 &&
            stream.getVideoTracks().some((tTrack) => tTrack.enabled && tTrack.readyState === "live")
        );

        const showVideo = isScreenShare || (callType === "video" && isVideoEnabled && hasLiveVideoTrack);

        useEffect(() => {
            if (!stream) return;
            const bump = () => setTrackTick((n) => n + 1);
            stream.addEventListener("addtrack", bump);
            stream.addEventListener("removetrack", bump);
            stream.getTracks().forEach((tr) => {
                tr.addEventListener("unmute", bump);
                tr.addEventListener("ended", bump);
            });
            return () => {
                stream.removeEventListener("addtrack", bump);
                stream.removeEventListener("removetrack", bump);
                stream.getTracks().forEach((tr) => {
                    tr.removeEventListener("unmute", bump);
                    tr.removeEventListener("ended", bump);
                });
            };
        }, [stream]);

        useEffect(() => {
            const audioEl = audioRef.current as AudioElWithSink | null;
            if (isLocal || !audioEl || !stream) return;

            const audioTracks = stream.getAudioTracks();
            if (audioTracks.length === 0) return;

            audioEl.srcObject = new MediaStream(audioTracks);
            audioEl.muted = false;
            audioEl.volume = 1.0;

            if (selectedSpeakerId && typeof audioEl.setSinkId === "function") {
                audioEl.setSinkId(selectedSpeakerId).catch(() => { });
            }

            audioEl.play().catch(() => {
                onAudioAutoplayBlocked?.();
            });
        }, [stream, isLocal, audioUnlockTick, selectedSpeakerId, onAudioAutoplayBlocked]);

        const tryPlayVideo = useCallback(() => {
            const video = videoRef.current;
            if (!video) return;
            video.muted = true;
            video.defaultMuted = true;
            video.play().catch(() => { });
        }, []);

        useEffect(() => {
            const video = videoRef.current;
            if (!video || !stream || !showVideo) return;

            video.srcObject = stream;
            video.setAttribute("playsinline", "true");
            video.setAttribute("webkit-playsinline", "true");
            tryPlayVideo();
        }, [stream, showVideo, tryPlayVideo]);

        const borderColor = isScreenShare
            ? "#29B6F6"
            : isSpeaking
                ? "#F2A900"
                : isPinned
                    ? "#38BDF8"
                    : "rgba(255, 255, 255, 0.14)";

        return (
            <Box
                sx={{
                    position: "relative",
                    width: "100%",
                    height: "100%",
                    minHeight: 0,
                    borderRadius: compact ? "14px" : "18px",
                    overflow: "hidden",
                    bgcolor: "#0c1520",
                    border: isSpeaking || isScreenShare ? `3px solid ${borderColor}` : `1.5px solid ${borderColor}`,
                    boxShadow: isSpeaking
                        ? "0 0 0 3px rgba(242, 169, 0, 0.25), 0 10px 26px rgba(0,0,0,0.6)"
                        : "0 8px 24px rgba(0,0,0,0.5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "border-color 0.2s ease, box-shadow 0.2s ease",
                }}
            >
                {!isLocal && <audio ref={audioRef} autoPlay playsInline style={{ display: "none" }} />}

                {showVideo ? (
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        onLoadedMetadata={tryPlayVideo}
                        onCanPlay={tryPlayVideo}
                        style={{
                            width: "100%",
                            height: "100%",
                            objectFit: isScreenShare ? "contain" : "cover",
                            transform: isLocal && !isScreenShare ? "scaleX(-1)" : "none",
                            backgroundColor: "#0c1520",
                        }}
                    />
                ) : (
                    <Box
                        sx={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: compact ? 0.6 : 1.2,
                            width: "100%",
                            height: "100%",
                            background: "radial-gradient(circle at center, #002F6C 0%, #00122e 75%, #050a10 100%)",
                            p: compact ? 1 : 2,
                            textAlign: "center",
                        }}
                    >
                        <Box sx={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {!compact && (
                                <Box
                                    sx={{
                                        position: "absolute",
                                        width: 86,
                                        height: 86,
                                        borderRadius: "50%",
                                        border: "2px solid rgba(242, 169, 0, 0.45)",
                                        animation: `${pulseRing} 2.5s infinite ease-out`,
                                    }}
                                />
                            )}
                            <Avatar
                                sx={{
                                    width: compact ? 44 : 70,
                                    height: compact ? 44 : 70,
                                    bgcolor: "#002F6C",
                                    color: "#F2A900",
                                    fontSize: compact ? "1.15rem" : "1.9rem",
                                    fontWeight: 900,
                                    border: "2.5px solid #F2A900",
                                    boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
                                }}
                            >
                                {peerName.charAt(0).toUpperCase()}
                            </Avatar>
                        </Box>
                        {!compact && (
                            <>
                                <Typography variant="body1" sx={{ color: "white", fontWeight: 800 }}>
                                    {peerName}
                                </Typography>
                                <Chip
                                    label={
                                        isLocal
                                            ? t("call_your_cam_off", "Your Camera Off")
                                            : callType === "audio"
                                                ? t("call_audio_only", "Audio Only")
                                                : t("call_cam_off_badge", "Camera Off")
                                    }
                                    size="small"
                                    sx={{ bgcolor: "rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.85)", fontSize: "0.72rem", height: 22, fontWeight: 700 }}
                                />
                            </>
                        )}
                    </Box>
                )}

                {hasHandRaised && (
                    <Chip
                        icon={<PanToolIcon sx={{ color: "#FFC107 !important", fontSize: 15 }} />}
                        label={compact ? "" : t("call_hand_raised", "Hand Raised")}
                        size="small"
                        sx={{
                            position: "absolute",
                            top: 8,
                            left: 8,
                            bgcolor: "rgba(0,0,0,0.82)",
                            color: "white",
                            fontWeight: 800,
                            border: "1px solid #FFC107",
                            fontSize: "0.7rem",
                            backdropFilter: "blur(6px)",
                        }}
                    />
                )}

                {onTogglePin && !compact && (
                    <Tooltip title={isPinned ? t("call_unpin_tile", "Unpin") : t("call_pin_tile", "Spotlight")}>
                        <IconButton
                            size="small"
                            onClick={(e) => {
                                e.stopPropagation();
                                onTogglePin();
                            }}
                            sx={{
                                position: "absolute",
                                top: 8,
                                right: 8,
                                bgcolor: isPinned ? "#F2A900" : "rgba(0,0,0,0.55)",
                                color: isPinned ? "#002F6C" : "rgba(255,255,255,0.85)",
                                backdropFilter: "blur(6px)",
                                "&:hover": { bgcolor: isPinned ? "#d99800" : "rgba(0,0,0,0.8)" },
                            }}
                        >
                            <PushPinIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                    </Tooltip>
                )}

                <Box
                    sx={{
                        position: "absolute",
                        bottom: compact ? 6 : 10,
                        left: compact ? 6 : 10,
                        maxWidth: "calc(100% - 48px)",
                        bgcolor: "rgba(0, 0, 0, 0.72)",
                        backdropFilter: "blur(8px)",
                        px: compact ? 0.8 : 1.1,
                        py: 0.35,
                        borderRadius: 2,
                        display: "flex",
                        alignItems: "center",
                        gap: 0.6,
                        border: "1px solid rgba(255,255,255,0.14)",
                    }}
                >
                    <Typography noWrap sx={{ color: "white", fontWeight: 800, fontSize: compact ? "0.68rem" : "0.78rem" }}>
                        {peerName} {isLocal ? `(${t("call_you_label", "You")})` : ""}
                    </Typography>
                    {!compact && isHostBadge && (
                        <Chip
                            label={t("call_host_badge", "Host")}
                            size="small"
                            sx={{ height: 16, fontSize: "0.58rem", fontWeight: 900, bgcolor: "#F2A900", color: "#002F6C" }}
                        />
                    )}
                    {!compact && (
                        <Chip
                            label={peerRole}
                            size="small"
                            sx={{ height: 16, fontSize: "0.6rem", fontWeight: 700, bgcolor: "rgba(242, 169, 0, 0.25)", color: "#F2A900" }}
                        />
                    )}
                </Box>

                {isAudioMuted && (
                    <Box
                        sx={{
                            position: "absolute",
                            bottom: compact ? 6 : 10,
                            right: compact ? 6 : 10,
                            bgcolor: "rgba(211, 47, 47, 0.95)",
                            color: "white",
                            width: compact ? 22 : 28,
                            height: compact ? 22 : 28,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            boxShadow: "0 2px 8px rgba(0,0,0,0.45)",
                        }}
                    >
                        <MicOffIcon sx={{ fontSize: compact ? 13 : 16 }} />
                    </Box>
                )}
            </Box>
        );
    };

export const Calling: React.FC<{
    onBack: () => void;
    initialRoomId?: string;
    initialCallType?: "video" | "audio";
    initialIsInitiator?: boolean;
}> = ({ onBack, initialRoomId, initialCallType = "video", initialIsInitiator = false }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { lastEvent } = useRealtime();
    const isOfficer = OFFICER_ROLES.includes(user?.role ?? "");
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const [view, setView] = useState<"lobby" | "connecting" | "call" | "concluded">(
        initialRoomId ? "connecting" : "lobby"
    );
    const [callType, setCallType] = useState<"video" | "audio">(initialCallType);
    const [statusText, setStatusText] = useState(() => t("connecting_call", "Connecting…"));
    const [audioMuted, setAudioMuted] = useState(false);
    const [videoMuted, setVideoMuted] = useState(initialCallType === "audio");
    const [isScreenSharing, setIsScreenSharing] = useState(false);

    // Pro Layout & Active Speaker States
    const [layoutMode, setLayoutMode] = useState<"auto" | "gallery">("auto");
    const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);
    const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
    const [hideSelfPip, setHideSelfPip] = useState(false);

    // Device Management & Diagnostics States (Critical for Laptops)
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
    const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
    const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
    const [selectedMicId, setSelectedMicId] = useState("");
    const [selectedCamId, setSelectedCamId] = useState("");
    const [selectedSpeakerId, setSelectedSpeakerId] = useState("");
    const [micLevel, setMicLevel] = useState(0);
    const [hasDedicatedTurn, setHasDedicatedTurn] = useState<boolean | null>(null);

    // True Call Host & Host-Granted Screen Share Permission States
    const [roomHostId, setRoomHostId] = useState<string | null>(null);
    const [isActualHost, setIsActualHost] = useState<boolean>(initialIsInitiator);
    const [canShareScreen, setCanShareScreen] = useState<boolean>(initialIsInitiator);
    const [screenShareAllowedIds, setScreenShareAllowedIds] = useState<string[]>([]);
    const [hostExitDialogOpen, setHostExitDialogOpen] = useState(false);
    const [selectedNewHostId, setSelectedNewHostId] = useState<string>("");
    const [screenShareRequests, setScreenShareRequests] = useState<ScreenShareRequestItem[]>([]);
    const [callToast, setCallToast] = useState<string | null>(null);
    const [audioBlocked, setAudioBlocked] = useState(false);
    const [audioUnlockTick, setAudioUnlockTick] = useState(0);
    const [openPermissionsModal, setOpenPermissionsModal] = useState(false);

    // Lobby dialogs
    const [membersOpen, setMembersOpen] = useState(false);
    const [groupPickerOpen, setGroupPickerOpen] = useState(false);
    const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
    const [groupCallTitle, setGroupCallTitle] = useState("");

    const [members, setMembers] = useState<DirectoryMember[]>([]);
    const [permError, setPermError] = useState("");
    const [starting, setStarting] = useState(false);
    const [ringingMemberId, setRingingMemberId] = useState<string | null>(null);
    const [isCallerWaiting, setIsCallerWaiting] = useState(false);

    const [callDuration, setCallDuration] = useState(0);

    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);

    const [activeCallInfo, setActiveCallInfo] = useState<{
        active: boolean;
        room_id: string | null;
        participant_count: number;
        call_type?: "video" | "audio";
        meeting_title?: string | null;
    }>({ active: false, room_id: null, participant_count: 0, call_type: "video", meeting_title: null });

    const [drawerOpen, setDrawerOpen] = useState(false);

    const [isHandRaised, setIsHandRaised] = useState(false);
    const [raisedHands, setRaisedHands] = useState<{ [peerId: string]: string }>({});
    const [floatingEmojis, setFloatingEmojis] = useState<FloatingEmoji[]>([]);

    const rtcConfigRef = useRef<RTCConfiguration>(DEFAULT_RTC_CONFIG);
    const cameraStreamRef = useRef<MediaStream | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const screenStreamRef = useRef<MediaStream | null>(null);
    const isScreenSharingRef = useRef<boolean>(false);
    const callTypeRef = useRef<"video" | "audio">(initialCallType);
    const videoMutedRef = useRef<boolean>(initialCallType === "audio");
    const audioMutedRef = useRef<boolean>(false);
    const lastShareReqAtRef = useRef<number>(0);

    const peerConnectionsRef = useRef<{ [peerId: string]: RTCPeerConnection }>({});
    const peerStreamsRef = useRef<{ [peerId: string]: MediaStream }>({});
    const peerMediaStatesRef = useRef<{
        [peerId: string]: { audioMuted: boolean; videoEnabled: boolean; isScreenSharing: boolean };
    }>({});
    const iceCandidateBuffersRef = useRef<{ [peerId: string]: RTCIceCandidateInit[] }>({});
    const existingPeerFallbackTimersRef = useRef<{ [peerId: string]: ReturnType<typeof setTimeout> }>({});
    const iceDisconnectTimersRef = useRef<{ [peerId: string]: ReturnType<typeof setTimeout> }>({});
    const wsRef = useRef<WebSocket | null>(null);
    const currentRoomIdRef = useRef<string | null>(initialRoomId ?? null);
    const hasConnectedAnyPeerRef = useRef<boolean>(false);
    const onBackRef = useRef(onBack);

    const myUserIdLower = String(user?.user_id || "").toLowerCase();

    useEffect(() => {
        onBackRef.current = onBack;
    }, [onBack]);

    useEffect(() => {
        isScreenSharingRef.current = isScreenSharing;
    }, [isScreenSharing]);

    useEffect(() => {
        callTypeRef.current = callType;
    }, [callType]);

    useEffect(() => {
        videoMutedRef.current = videoMuted;
    }, [videoMuted]);

    useEffect(() => {
        audioMutedRef.current = audioMuted;
    }, [audioMuted]);

    const refreshDevicesList = useCallback(async () => {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        try {
            const list = await navigator.mediaDevices.enumerateDevices();
            setAudioInputs(list.filter((d) => d.kind === "audioinput"));
            setVideoInputs(list.filter((d) => d.kind === "videoinput"));
            setAudioOutputs(list.filter((d) => d.kind === "audiooutput"));
        } catch { }
    }, []);

    useEffect(() => {
        void refreshDevicesList();
        const navMedia = navigator.mediaDevices;
        if (navMedia && typeof navMedia.addEventListener === "function") {
            const onDeviceChange = () => void refreshDevicesList();
            navMedia.addEventListener("devicechange", onDeviceChange);
            return () => navMedia.removeEventListener("devicechange", onDeviceChange);
        }
    }, [refreshDevicesList]);

    useEffect(() => {
        let timer: any = null;
        if (view === "call") {
            setCallDuration(0);
            timer = setInterval(() => {
                setCallDuration((prev) => prev + 1);
            }, 1000);
        } else {
            setCallDuration(0);
        }
        return () => {
            if (timer) clearInterval(timer);
        };
    }, [view]);

    // Active Speaker & Local Mic Level Analyser during call
    useEffect(() => {
        if (view !== "call") {
            setActiveSpeakerId(null);
            setMicLevel(0);
            return;
        }
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;

        let ctx: AudioContext | null = null;
        try {
            ctx = new AudioCtx();
        } catch {
            return;
        }

        const analysers: Array<{ id: string; analyser: AnalyserNode; source: MediaStreamAudioSourceNode; data: Uint8Array }> = [];

        const attachStream = (id: string, st: MediaStream | null) => {
            if (!ctx || !st || st.getAudioTracks().length === 0) return;
            try {
                const source = ctx.createMediaStreamSource(new MediaStream(st.getAudioTracks()));
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 256;
                source.connect(analyser);
                analysers.push({ id, analyser, source, data: new Uint8Array(analyser.frequencyBinCount) });
            } catch { }
        };

        if (!audioMuted) attachStream(myUserIdLower, localStream);
        remoteParticipants.forEach((p) => {
            if (!p.audioMuted) attachStream(p.peerId.toLowerCase(), p.stream);
        });

        const interval = setInterval(() => {
            let loudestId: string | null = null;
            let loudestVal = 14; // Noise floor threshold
            let myLevel = 0;

            for (const entry of analysers) {
                entry.analyser.getByteFrequencyData(entry.data as unknown as Uint8Array<ArrayBuffer>);
                let sum = 0;
                for (let i = 0; i < entry.data.length; i++) sum += entry.data[i];
                const avg = sum / entry.data.length;

                if (entry.id === myUserIdLower) {
                    myLevel = Math.min(100, Math.round((avg / 65) * 100));
                }
                if (avg > loudestVal) {
                    loudestVal = avg;
                    loudestId = entry.id;
                }
            }
            setMicLevel(myLevel);
            if (loudestId) {
                setActiveSpeakerId(loudestId);
            }
        }, 220);

        return () => {
            clearInterval(interval);
            analysers.forEach((a) => {
                try { a.source.disconnect(); } catch { }
            });
            if (ctx) {
                ctx.close().catch(() => { });
            }
        };
    }, [view, localStream, remoteParticipants, audioMuted, myUserIdLower]);

    // Caller-Side Ringing Chime controller
    useEffect(() => {
        if (view === "call" && isCallerWaiting && remoteParticipants.length === 0) {
            void startOutgoingRingback();
            const maxRingTimer = setTimeout(() => {
                stopOutgoingRingback();
                setIsCallerWaiting(false);
            }, 45000);
            return () => {
                clearTimeout(maxRingTimer);
                stopOutgoingRingback();
            };
        } else {
            stopOutgoingRingback();
            if (view === "call" && isCallerWaiting && remoteParticipants.length > 0) {
                setIsCallerWaiting(false);
                if (!hasConnectedAnyPeerRef.current) {
                    hasConnectedAnyPeerRef.current = true;
                    void playCallConnectedChime();
                }
            }
        }
    }, [view, isCallerWaiting, remoteParticipants.length]);

    const fetchActiveCallStatus = useCallback(async () => {
        try {
            const res = await apiClient.get("/calling/active");
            const data = res.data || {};
            setActiveCallInfo({
                active: Boolean(data.is_active ?? data.active),
                room_id: data.room_id || null,
                participant_count: data.participant_count || 0,
                call_type: data.call_type || "video",
                meeting_title: data.meeting_title || null,
            });
        } catch { }
    }, []);

    useEffect(() => {
        fetchActiveCallStatus();
        apiClient
            .get<DirectoryMember[]>("/members/directory")
            .then((res) => {
                setMembers(Array.isArray(res.data) ? res.data : []);
            })
            .catch(() => {
                apiClient
                    .get<DirectoryMember[]>("/members")
                    .then((res) => {
                        setMembers(Array.isArray(res.data) ? res.data : []);
                    })
                    .catch(() => { });
            });
    }, [fetchActiveCallStatus]);

    useEffect(() => {
        if (
            lastEvent?.type === "INCOMING_CALL" ||
            lastEvent?.type === "CALL_ENDED" ||
            lastEvent?.type === "CALL_DECLINED" ||
            lastEvent?.type === "CALL_STARTED"
        ) {
            fetchActiveCallStatus();
        }
    }, [lastEvent, fetchActiveCallStatus]);

    const sendMyMediaState = useCallback(() => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;
        wsRef.current.send(
            JSON.stringify({
                type: "peer-media-state",
                peer_id: user?.user_id,
                audio_muted: audioMutedRef.current,
                video_enabled: !videoMutedRef.current && callTypeRef.current === "video",
                is_screen_sharing: isScreenSharingRef.current,
            })
        );
    }, [user?.user_id]);

    const stopScreenShare = useCallback((notifyServer = true) => {
        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
            screenStreamRef.current = null;
        }
        isScreenSharingRef.current = false;
        setIsScreenSharing(false);

        const camTrack = cameraStreamRef.current?.getVideoTracks().find((tr) => tr.readyState === "live");
        const audioTracks = localStreamRef.current?.getAudioTracks() || [];

        if (camTrack) {
            Object.values(peerConnectionsRef.current).forEach((pc) => {
                const sender = pc.getSenders().find((s) => s.track?.kind === "video");
                if (sender) sender.replaceTrack(camTrack).catch(() => { });
            });
            setLocalStream(new MediaStream([camTrack, ...audioTracks]));
        } else {
            Object.values(peerConnectionsRef.current).forEach((pc) => {
                const sender = pc.getSenders().find((s) => s.track?.kind === "video");
                if (sender) sender.replaceTrack(null).catch(() => { });
            });
            setLocalStream(audioTracks.length > 0 ? new MediaStream([...audioTracks]) : null);
        }

        if (notifyServer && wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: "screen-share-stopped", sender_id: user?.user_id }));
            sendMyMediaState();
        }
    }, [user?.user_id, sendMyMediaState]);

    const closePeerByKey = useCallback((peerId: string) => {
        const keyLower = peerId.toLowerCase();
        if (existingPeerFallbackTimersRef.current[keyLower]) {
            clearTimeout(existingPeerFallbackTimersRef.current[keyLower]);
            delete existingPeerFallbackTimersRef.current[keyLower];
        }
        if (iceDisconnectTimersRef.current[keyLower]) {
            clearTimeout(iceDisconnectTimersRef.current[keyLower]);
            delete iceDisconnectTimersRef.current[keyLower];
        }
        Object.keys(peerConnectionsRef.current).forEach((k) => {
            if (k.toLowerCase() === keyLower) {
                try { peerConnectionsRef.current[k].close(); } catch { }
                delete peerConnectionsRef.current[k];
            }
        });
        delete peerStreamsRef.current[keyLower];
        delete iceCandidateBuffersRef.current[keyLower];
        delete iceCandidateBuffersRef.current[peerId];
    }, []);

    const cleanUpAllConnections = useCallback(() => {
        stopRingtone();
        stopOutgoingRingback();
        setIsCallerWaiting(false);
        setHostExitDialogOpen(false);
        setSelectedNewHostId("");
        setScreenShareRequests([]);
        setAudioBlocked(false);
        setPinnedPeerId(null);
        setActiveSpeakerId(null);
        hasConnectedAnyPeerRef.current = false;

        Object.values(existingPeerFallbackTimersRef.current).forEach((tid) => clearTimeout(tid));
        existingPeerFallbackTimersRef.current = {};
        Object.values(iceDisconnectTimersRef.current).forEach((tid) => clearTimeout(tid));
        iceDisconnectTimersRef.current = {};

        if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach((tr) => tr.stop());
            screenStreamRef.current = null;
        }

        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach((tr) => tr.stop());
            cameraStreamRef.current = null;
        }

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((tr) => tr.stop());
            localStreamRef.current = null;
        }
        setLocalStream(null);
        isScreenSharingRef.current = false;
        setIsScreenSharing(false);
        setCanShareScreen(false);
        setScreenShareAllowedIds([]);
        setRoomHostId(null);
        setIsActualHost(false);
        setRaisedHands({});

        Object.values(peerConnectionsRef.current).forEach((pc) => {
            try { pc.close(); } catch { }
        });
        peerConnectionsRef.current = {};
        peerStreamsRef.current = {};
        peerMediaStatesRef.current = {};
        iceCandidateBuffersRef.current = {};
        setRemoteParticipants([]);

        if (wsRef.current) {
            const ws = wsRef.current;
            wsRef.current = null;
            if (ws.readyState === WebSocket.OPEN) {
                try {
                    ws.send(JSON.stringify({ type: "hangup", peer_id: user?.user_id }));
                } catch { }
                ws.close();
            }
        }
    }, [user?.user_id]);

    useEffect(() => {
        return () => {
            cleanUpAllConnections();
        };
    }, [cleanUpAllConnections]);

    const handleExplicitHangUp = (terminateMeetingForAll = false, transferHostToId?: string) => {
        const activeRoom = currentRoomIdRef.current;

        if (terminateMeetingForAll && activeRoom && isActualHost) {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
                try {
                    wsRef.current.send(JSON.stringify({ type: "host-end-meeting" }));
                } catch { }
            }
            apiClient.post("/calling/end", { room_id: activeRoom }).catch(() => { });
        } else if (!terminateMeetingForAll && isActualHost && transferHostToId && wsRef.current?.readyState === WebSocket.OPEN) {
            try {
                wsRef.current.send(
                    JSON.stringify({
                        type: "host-transfer",
                        target_peer_id: transferHostToId,
                    })
                );
            } catch { }
        }

        cleanUpAllConnections();
        setView("lobby");
        fetchActiveCallStatus();
        onBackRef.current();
    };

    const handleHangUpButtonClick = () => {
        if (isActualHost) {
            const defaultCandidate =
                remoteParticipants.find((p) => OFFICER_ROLES.includes(p.peerRole))?.peerId ||
                remoteParticipants[0]?.peerId ||
                "";
            setSelectedNewHostId(defaultCandidate);
            setHostExitDialogOpen(true);
        } else {
            handleExplicitHangUp(false);
        }
    };

    useEffect(() => {
        if (initialRoomId) {
            const timer = setTimeout(() => {
                void initCall(initialRoomId, initialIsInitiator, initialCallType);
            }, 250);
            return () => clearTimeout(timer);
        }
    }, [initialRoomId, initialCallType, initialIsInitiator]);

    const drainIceForPeer = async (peerIdLower: string, pc: RTCPeerConnection) => {
        const buf = iceCandidateBuffersRef.current[peerIdLower] || [];
        delete iceCandidateBuffersRef.current[peerIdLower];
        for (const c of buf) {
            try {
                await pc.addIceCandidate(new RTCIceCandidate(c));
            } catch { }
        }
    };

    const sendOfferToPeer = useCallback(async (peerKey: string, targetPeerId: string, pc: RTCPeerConnection, iceRestart = false) => {
        try {
            if (!iceRestart && pc.signalingState !== "stable") return;
            const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
            await pc.setLocalDescription(offer);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(
                    JSON.stringify({
                        type: "offer",
                        offer: pc.localDescription,
                        sender_id: user?.user_id,
                        sender_name: user?.full_name,
                        sender_role: user?.role,
                        target_peer_id: targetPeerId,
                    })
                );
            }
        } catch (err) {
            console.error("Offer error to peer:", peerKey, err);
        }
    }, [user?.user_id, user?.full_name, user?.role]);

    const getOrCreatePeerConnection = (
        targetPeerId: string,
        targetPeerName: string,
        targetPeerRole: string,
        isInitiator: boolean,
        targetIsHost = false,
        forceRecreate = false
    ): RTCPeerConnection => {
        const peerKey = targetPeerId.toLowerCase();

        if (existingPeerFallbackTimersRef.current[peerKey]) {
            clearTimeout(existingPeerFallbackTimersRef.current[peerKey]);
            delete existingPeerFallbackTimersRef.current[peerKey];
        }

        if (forceRecreate) {
            closePeerByKey(peerKey);
        } else if (peerConnectionsRef.current[peerKey]) {
            return peerConnectionsRef.current[peerKey];
        }

        const pc = new RTCPeerConnection(rtcConfigRef.current);
        peerConnectionsRef.current[peerKey] = pc;
        const peerMediaStream = new MediaStream();
        peerStreamsRef.current[peerKey] = peerMediaStream;

        const streamToSend = localStreamRef.current;
        const hasLocalAudio = Boolean(streamToSend && streamToSend.getAudioTracks().length > 0);
        const hasLocalVideo = Boolean(streamToSend && streamToSend.getVideoTracks().length > 0);

        if (streamToSend) {
            streamToSend.getTracks().forEach((track) => {
                pc.addTrack(track, streamToSend);
            });
        }

        if (!hasLocalAudio) {
            try { pc.addTransceiver("audio", { direction: "recvonly" }); } catch { }
        }
        if (!hasLocalVideo && callTypeRef.current === "video") {
            try { pc.addTransceiver("video", { direction: "recvonly" }); } catch { }
        }

        const publishStreamUpdate = () => {
            const updatedStream = new MediaStream(peerMediaStream.getTracks());
            const cachedMedia = peerMediaStatesRef.current[peerKey];
            const hasVideoTrack = updatedStream.getVideoTracks().some((tr) => tr.readyState === "live");

            setRemoteParticipants((prev) => {
                const existing = prev.find((p) => p.peerId.toLowerCase() === peerKey);
                const resolvedVideoEnabled = cachedMedia
                    ? cachedMedia.videoEnabled
                    : existing
                        ? existing.videoEnabled || hasVideoTrack
                        : callTypeRef.current === "video" || hasVideoTrack;
                const resolvedAudioMuted = cachedMedia
                    ? cachedMedia.audioMuted
                    : existing?.audioMuted ?? false;
                const resolvedSharing = cachedMedia
                    ? cachedMedia.isScreenSharing
                    : existing?.isScreenSharing ?? false;

                if (existing) {
                    return prev.map((p) =>
                        p.peerId.toLowerCase() === peerKey
                            ? {
                                ...p,
                                peerName: targetPeerName || p.peerName,
                                peerRole: targetPeerRole || p.peerRole,
                                stream: updatedStream,
                                audioMuted: resolvedAudioMuted,
                                videoEnabled: resolvedVideoEnabled,
                                isScreenSharing: resolvedSharing,
                                isHost: targetIsHost || p.isHost,
                            }
                            : p
                    );
                }
                return [
                    ...prev,
                    {
                        peerId: targetPeerId,
                        peerName: targetPeerName,
                        peerRole: targetPeerRole,
                        stream: updatedStream,
                        audioMuted: resolvedAudioMuted,
                        videoEnabled: resolvedVideoEnabled,
                        isScreenSharing: resolvedSharing,
                        isHost: targetIsHost,
                    },
                ];
            });
        };

        pc.ontrack = (evt) => {
            const inboundTracks = evt.streams?.[0]?.getTracks() || [evt.track];
            inboundTracks.forEach((tr) => {
                const existingSameKind = peerMediaStream.getTracks().filter((tOld) => tOld.kind === tr.kind && tOld.id !== tr.id);
                existingSameKind.forEach((tOld) => peerMediaStream.removeTrack(tOld));
                if (!peerMediaStream.getTracks().some((tCur) => tCur.id === tr.id)) {
                    peerMediaStream.addTrack(tr);
                }
                tr.onunmute = () => {
                    publishStreamUpdate();
                };
            });

            publishStreamUpdate();
        };

        pc.onicecandidate = (evt) => {
            if (evt.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(
                    JSON.stringify({
                        type: "candidate",
                        candidate: evt.candidate.toJSON(),
                        sender_id: user?.user_id,
                        target_peer_id: targetPeerId,
                    })
                );
            }
        };

        pc.oniceconnectionstatechange = () => {
            if (iceDisconnectTimersRef.current[peerKey]) {
                clearTimeout(iceDisconnectTimersRef.current[peerKey]);
                delete iceDisconnectTimersRef.current[peerKey];
            }

            if (pc.iceConnectionState === "failed") {
                void sendOfferToPeer(peerKey, targetPeerId, pc, true);
            } else if (pc.iceConnectionState === "disconnected") {
                iceDisconnectTimersRef.current[peerKey] = setTimeout(() => {
                    if (
                        peerConnectionsRef.current[peerKey] === pc &&
                        (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed")
                    ) {
                        void sendOfferToPeer(peerKey, targetPeerId, pc, true);
                    }
                }, 3500);
            }
        };

        if (isInitiator) {
            void sendOfferToPeer(peerKey, targetPeerId, pc, false);
        }

        return pc;
    };

    const acquireLaptopSafeMedia = async (wantVideo: boolean): Promise<{ stream: MediaStream; gotVideo: boolean; warningMsg?: string }> => {
        const audioConstraints: MediaTrackConstraints = {
            ...(selectedMicId ? { deviceId: { exact: selectedMicId } } : {}),
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
        };

        const videoConstraintsPrimary: MediaTrackConstraints | boolean = wantVideo
            ? {
                ...(selectedCamId ? { deviceId: { exact: selectedCamId } } : {}),
                width: { ideal: 1280 },
                height: { ideal: 720 },
                ...(isMobile && !selectedCamId ? { facingMode: "user" } : {}),
            }
            : false;

        try {
            const st = await navigator.mediaDevices.getUserMedia({
                video: videoConstraintsPrimary,
                audio: audioConstraints,
            });
            return { stream: st, gotVideo: wantVideo && st.getVideoTracks().length > 0 };
        } catch {
            if (wantVideo) {
                try {
                    const st = await navigator.mediaDevices.getUserMedia({
                        video: selectedCamId ? { deviceId: { exact: selectedCamId } } : true,
                        audio: true,
                    });
                    return { stream: st, gotVideo: st.getVideoTracks().length > 0 };
                } catch { }
            }
            const st = await navigator.mediaDevices.getUserMedia({ audio: true });
            return {
                stream: st,
                gotVideo: false,
                warningMsg: wantVideo
                    ? t("call_no_cam_audio_only", "Camera not available – running in audio-only mode")
                    : undefined,
            };
        }
    };

    async function initCall(roomId: string, isInitiator: boolean, selectedType: "video" | "audio" = "video") {
        stopRingtone();
        stopOutgoingRingback();
        hasConnectedAnyPeerRef.current = false;
        currentRoomIdRef.current = roomId;
        const isAudio = selectedType === "audio";
        callTypeRef.current = selectedType;
        videoMutedRef.current = isAudio;
        audioMutedRef.current = false;
        setCallType(selectedType);
        setAudioMuted(false);
        setVideoMuted(isAudio);
        setAudioBlocked(false);
        setPermError("");
        setStatusText(t("call_accessing_devices", "Accessing audio & devices…"));
        setRemoteParticipants([]);
        setScreenShareRequests([]);
        setPinnedPeerId(null);
        setIsCallerWaiting(isInitiator);
        setIsActualHost(isInitiator);
        setCanShareScreen(isInitiator);

        try {
            const iceRes = await apiClient.get<{ iceServers: RTCIceServer[]; has_dedicated_turn?: boolean }>(
                "/calling/ice-servers",
                { timeout: 3000 }
            );
            if (Array.isArray(iceRes.data?.iceServers) && iceRes.data.iceServers.length > 0) {
                rtcConfigRef.current = {
                    iceServers: iceRes.data.iceServers,
                    iceCandidatePoolSize: 10,
                    iceTransportPolicy: "all",
                };
            }
            setHasDedicatedTurn(Boolean(iceRes.data?.has_dedicated_turn));
        } catch {
            rtcConfigRef.current = DEFAULT_RTC_CONFIG;
            setHasDedicatedTurn(false);
        }

        let stream: MediaStream;
        const wantVideo = !isAudio;

        try {
            const acquired = await acquireLaptopSafeMedia(wantVideo);
            stream = acquired.stream;
            if (acquired.warningMsg) setPermError(acquired.warningMsg);
            if (wantVideo && !acquired.gotVideo) {
                videoMutedRef.current = true;
                setVideoMuted(true);
            }
        } catch {
            setIsCallerWaiting(false);
            setPermError(t("call_mic_denied", "Microphone access denied. Please check browser permissions."));
            setView("lobby");
            return;
        }

        const activeAudioTrack = stream.getAudioTracks()[0];
        const activeVideoTrack = stream.getVideoTracks()[0];
        if (activeAudioTrack?.getSettings().deviceId) {
            setSelectedMicId(activeAudioTrack.getSettings().deviceId || "");
        }
        if (activeVideoTrack?.getSettings().deviceId) {
            setSelectedCamId(activeVideoTrack.getSettings().deviceId || "");
        }
        void refreshDevicesList();

        cameraStreamRef.current = stream;
        localStreamRef.current = stream;
        setLocalStream(stream);
        setView("call");

        const token = localStorage.getItem("chatup_token") ?? "";
        const ws = new WebSocket(
            `${SECURE_WS_URL}/api/v1/calling/ws/${roomId}?token=${encodeURIComponent(token)}`
        );
        wsRef.current = ws;

        ws.onopen = () => {
            setStatusText(
                isInitiator
                    ? t("call_ringing_members", "Ringing selected members…")
                    : t("call_connected_conf", "Connected to conference")
            );
            sendMyMediaState();
        };

        ws.onmessage = async (evt) => {
            let msg: Record<string, unknown>;
            try { msg = JSON.parse(evt.data as string) as Record<string, unknown>; }
            catch { return; }

            const type = msg.type as string;

            if (type === "room-info") {
                const incomingType = (String(msg.call_type || "video").toLowerCase()) as "video" | "audio";
                callTypeRef.current = incomingType;
                setCallType(incomingType);
                if (msg.host_id) {
                    setRoomHostId(String(msg.host_id).toLowerCase());
                }
                const serverIsHost = Boolean(msg.is_host);
                setIsActualHost(serverIsHost);
                setCanShareScreen(serverIsHost || Boolean(msg.can_share_screen));
                if (Array.isArray(msg.screen_share_allowed_ids)) {
                    setScreenShareAllowedIds(
                        msg.screen_share_allowed_ids.map((id) => String(id).toLowerCase())
                    );
                }
                if (incomingType === "audio") {
                    videoMutedRef.current = true;
                    setVideoMuted(true);
                    localStreamRef.current?.getVideoTracks().forEach((tr) => {
                        tr.enabled = false;
                        tr.stop();
                    });
                }
                sendMyMediaState();
                return;
            }

            if (type === "host-changed") {
                const newHostId = String(msg.host_id || "").toLowerCase();
                const newHostName = String(msg.new_host_name || "Member");
                const reason = String(msg.reason || "");

                setRoomHostId(newHostId);
                const amINowHost = newHostId === myUserIdLower;
                setIsActualHost(amINowHost);

                if (Array.isArray(msg.screen_share_allowed_ids)) {
                    const allowedList = msg.screen_share_allowed_ids.map((id) => String(id).toLowerCase());
                    setScreenShareAllowedIds(allowedList);
                    setCanShareScreen(amINowHost || allowedList.includes(myUserIdLower));
                } else if (amINowHost) {
                    setCanShareScreen(true);
                }

                setRemoteParticipants((prev) =>
                    prev.map((p) => ({
                        ...p,
                        isHost: p.peerId.toLowerCase() === newHostId,
                    }))
                );

                if (!amINowHost) {
                    setScreenShareRequests([]);
                }

                if (reason === "reclaimed") {
                    setCallToast(
                        amINowHost
                            ? t("call_you_reclaimed_host", "Welcome back! Host controls restored to you.")
                            : `${newHostName} ${t("call_reclaimed_host_other", "rejoined and reclaimed host controls.")}`
                    );
                } else {
                    setCallToast(
                        amINowHost
                            ? t("call_you_are_now_host", "You are now the meeting host.")
                            : `${newHostName} ${t("call_is_now_host", "is now the meeting host.")}`
                    );
                }
                return;
            }

            if (type === "screen-share-requested") {
                const reqId = String(msg.requester_id || "").toLowerCase();
                const reqName = String(msg.requester_name || "Member");
                if (!reqId) return;
                setScreenShareRequests((prev) => {
                    if (prev.some((r) => r.requesterId === reqId)) return prev;
                    return [...prev, { requesterId: reqId, requesterName: reqName }];
                });
                return;
            }

            if (type === "screen-share-permission") {
                const targetId = String(msg.target_peer_id || "").toLowerCase();
                const allowed = Boolean(msg.allowed);

                if (Array.isArray(msg.screen_share_allowed_ids)) {
                    setScreenShareAllowedIds(
                        msg.screen_share_allowed_ids.map((id) => String(id).toLowerCase())
                    );
                }
                setScreenShareRequests((prev) => prev.filter((r) => r.requesterId !== targetId));

                if (targetId === myUserIdLower) {
                    setCanShareScreen(allowed);
                    if (allowed) {
                        setCallToast(t("call_screen_share_granted", "Host granted you screen share permission!"));
                    } else {
                        if (isScreenSharingRef.current) {
                            stopScreenShare(false);
                        }
                        setCallToast(t("call_screen_share_revoked", "Host revoked your screen share permission."));
                    }
                }
                return;
            }

            if (type === "meeting-ended-by-host") {
                cleanUpAllConnections();
                setView("concluded");
                fetchActiveCallStatus();
                return;
            }

            if (type === "peer-mute-status") {
                const targetPeerId = String(msg.peer_id || "").toLowerCase();
                const isAudioMuted = Boolean(msg.audio_muted);
                const prevCached = peerMediaStatesRef.current[targetPeerId] || {
                    audioMuted: false,
                    videoEnabled: callTypeRef.current === "video",
                    isScreenSharing: false,
                };
                peerMediaStatesRef.current[targetPeerId] = { ...prevCached, audioMuted: isAudioMuted };

                setRemoteParticipants((prev) =>
                    prev.map((p) =>
                        p.peerId.toLowerCase() === targetPeerId ? { ...p, audioMuted: isAudioMuted } : p
                    )
                );
                return;
            }

            if (type === "peer-video-status") {
                const targetPeerId = String(msg.peer_id || "").toLowerCase();
                const isVideoEnabled = Boolean(msg.video_enabled);
                const prevCached = peerMediaStatesRef.current[targetPeerId] || {
                    audioMuted: false,
                    videoEnabled: true,
                    isScreenSharing: false,
                };
                peerMediaStatesRef.current[targetPeerId] = { ...prevCached, videoEnabled: isVideoEnabled };

                setRemoteParticipants((prev) =>
                    prev.map((p) =>
                        p.peerId.toLowerCase() === targetPeerId ? { ...p, videoEnabled: isVideoEnabled } : p
                    )
                );
                return;
            }

            if (type === "screen-share-started") {
                const targetPeerId = String(msg.sender_id || "").toLowerCase();
                const prevCached = peerMediaStatesRef.current[targetPeerId] || {
                    audioMuted: false,
                    videoEnabled: callTypeRef.current === "video",
                    isScreenSharing: false,
                };
                peerMediaStatesRef.current[targetPeerId] = { ...prevCached, isScreenSharing: true };

                setRemoteParticipants((prev) =>
                    prev.map((p) =>
                        p.peerId.toLowerCase() === targetPeerId ? { ...p, isScreenSharing: true } : p
                    )
                );
                return;
            }

            if (type === "screen-share-stopped") {
                const targetPeerId = String(msg.sender_id || "").toLowerCase();
                const prevCached = peerMediaStatesRef.current[targetPeerId] || {
                    audioMuted: false,
                    videoEnabled: callTypeRef.current === "video",
                    isScreenSharing: false,
                };
                peerMediaStatesRef.current[targetPeerId] = { ...prevCached, isScreenSharing: false };

                setRemoteParticipants((prev) =>
                    prev.map((p) =>
                        p.peerId.toLowerCase() === targetPeerId ? { ...p, isScreenSharing: false } : p
                    )
                );
                return;
            }

            if (type === "peer-media-state") {
                const targetPeerId = String(msg.peer_id || "").toLowerCase();
                const isAudioMuted = Boolean(msg.audio_muted);
                const isVideoEnabled = Boolean(msg.video_enabled);
                const isSharing = Boolean(msg.is_screen_sharing);

                peerMediaStatesRef.current[targetPeerId] = {
                    audioMuted: isAudioMuted,
                    videoEnabled: isVideoEnabled,
                    isScreenSharing: isSharing,
                };

                setRemoteParticipants((prev) =>
                    prev.map((p) =>
                        p.peerId.toLowerCase() === targetPeerId
                            ? { ...p, audioMuted: isAudioMuted, videoEnabled: isVideoEnabled, isScreenSharing: isSharing }
                            : p
                    )
                );
                return;
            }

            if (type === "existing-peer") {
                const pId = String(msg.peer_id || "");
                const pKey = pId.toLowerCase();
                const pName = (msg.peer_name as string) || "Member";
                const pRole = (msg.peer_role as string) || "MEMBER";
                const pIsHost = Boolean(msg.is_host);

                setRemoteParticipants((prev) =>
                    prev.map((p) =>
                        p.peerId.toLowerCase() === pKey ? { ...p, isHost: pIsHost } : p
                    )
                );

                if (existingPeerFallbackTimersRef.current[pKey]) {
                    clearTimeout(existingPeerFallbackTimersRef.current[pKey]);
                }
                existingPeerFallbackTimersRef.current[pKey] = setTimeout(() => {
                    delete existingPeerFallbackTimersRef.current[pKey];
                    if (!peerConnectionsRef.current[pKey] && wsRef.current?.readyState === WebSocket.OPEN) {
                        getOrCreatePeerConnection(pId, pName, pRole, true, pIsHost, false);
                    }
                }, 4500);
                return;
            }

            if (type === "peer-joined") {
                const pId = msg.peer_id as string;
                const pName = (msg.peer_name as string) || "Member";
                const pRole = (msg.peer_role as string) || "MEMBER";
                const pIsHost = Boolean(msg.is_host);

                getOrCreatePeerConnection(pId, pName, pRole, true, pIsHost, true);
                sendMyMediaState();
            } else if (type === "offer") {
                const targetId = String(msg.target_peer_id || "").toLowerCase();
                if (targetId && targetId !== myUserIdLower) return;

                const senderId = msg.sender_id as string;
                const senderKey = senderId.toLowerCase();
                const senderName = (msg.sender_name as string) || "Member";
                const senderRole = (msg.sender_role as string) || "MEMBER";

                let pc = getOrCreatePeerConnection(senderId, senderName, senderRole, false);
                if (pc.signalingState !== "stable") {
                    const amIPolite = myUserIdLower < senderKey;
                    if (!amIPolite) {
                        return;
                    }
                    try {
                        await pc.setLocalDescription({ type: "rollback" } as RTCSessionDescriptionInit);
                    } catch {
                        pc = getOrCreatePeerConnection(senderId, senderName, senderRole, false, false, true);
                    }
                }

                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(msg.offer as RTCSessionDescriptionInit));
                    await drainIceForPeer(senderKey, pc);

                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);

                    if (ws.readyState === WebSocket.OPEN) {
                        ws.send(
                            JSON.stringify({
                                type: "answer",
                                answer: pc.localDescription,
                                sender_id: user?.user_id,
                                target_peer_id: senderId,
                            })
                        );
                    }
                    sendMyMediaState();
                } catch (err: any) {
                    if (err.name !== "InvalidStateError") console.error("Offer error from peer:", senderId, err);
                }
            } else if (type === "answer") {
                const targetId = String(msg.target_peer_id || "").toLowerCase();
                if (targetId && targetId !== myUserIdLower) return;

                const senderId = String(msg.sender_id || "").toLowerCase();
                const pc = peerConnectionsRef.current[senderId];

                if (!pc || pc.signalingState !== "have-local-offer") return;

                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(msg.answer as RTCSessionDescriptionInit));
                    await drainIceForPeer(senderId, pc);
                } catch (err: any) {
                    if (err.name !== "InvalidStateError") console.error("Answer error from peer:", senderId, err);
                }
            } else if (type === "candidate" && msg.candidate) {
                const targetId = String(msg.target_peer_id || "").toLowerCase();
                if (targetId && targetId !== myUserIdLower) return;

                const senderKey = String(msg.sender_id || "").toLowerCase();
                const cand = msg.candidate as RTCIceCandidateInit;
                const pc = peerConnectionsRef.current[senderKey];

                if (pc && pc.remoteDescription) {
                    try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch { }
                } else {
                    if (!iceCandidateBuffersRef.current[senderKey]) {
                        iceCandidateBuffersRef.current[senderKey] = [];
                    }
                    iceCandidateBuffersRef.current[senderKey].push(cand);
                }
            } else if (type === "raise-hand") {
                const peerId = msg.peer_id as string;
                const peerName = msg.peer_name as string;
                const raised = msg.raised as boolean;
                setRaisedHands((prev) => {
                    const next = { ...prev };
                    if (raised) next[peerId] = peerName;
                    else delete next[peerId];
                    return next;
                });
            } else if (type === "emoji-reaction") {
                triggerFloatingEmoji(msg.emoji as string);
            } else if (type === "force-mute") {
                const audioTracks = localStreamRef.current?.getAudioTracks() ?? [];
                audioTracks.forEach((tr) => { tr.enabled = false; });
                audioMutedRef.current = true;
                setAudioMuted(true);
                broadcastMuteState(true);
                setCallToast(t("call_host_muted_you", "The President / Host has muted your microphone."));
            } else if (type === "force-stop-video") {
                const videoTracks = localStreamRef.current?.getVideoTracks() ?? [];
                videoTracks.forEach((tr) => { tr.enabled = false; tr.stop(); });
                videoMutedRef.current = true;
                setVideoMuted(true);
                broadcastVideoState(false);
                setCallToast(t("call_host_stopped_cam", "The President / Host has turned off your camera."));
            } else if (type === "force-kick") {
                alert(t("call_host_kicked_you", "You have been removed from the meeting by the President / Host."));
                handleExplicitHangUp(false);
            } else if (type === "peer-left" || type === "hangup") {
                const pId = String(msg.peer_id || "");
                const pIdLower = pId.toLowerCase();
                if (!pIdLower) return;

                closePeerByKey(pIdLower);
                delete peerMediaStatesRef.current[pIdLower];

                setPinnedPeerId((prev) => (prev && prev.toLowerCase() === pIdLower ? null : prev));
                setRemoteParticipants((prev) => prev.filter((p) => p.peerId.toLowerCase() !== pIdLower));
                setScreenShareRequests((prev) => prev.filter((r) => r.requesterId !== pIdLower));
                setRaisedHands((prev) => {
                    const next = { ...prev };
                    Object.keys(next).forEach((k) => {
                        if (k.toLowerCase() === pIdLower) delete next[k];
                    });
                    return next;
                });
            }
        };
    }

    function broadcastMuteState(isMuted: boolean) {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
                JSON.stringify({
                    type: "peer-media-state",
                    peer_id: user?.user_id,
                    audio_muted: isMuted,
                    video_enabled: !videoMutedRef.current && callTypeRef.current === "video",
                    is_screen_sharing: isScreenSharingRef.current,
                })
            );
            wsRef.current.send(
                JSON.stringify({
                    type: "peer-mute-status",
                    peer_id: user?.user_id,
                    audio_muted: isMuted,
                })
            );
        }
    }

    function broadcastVideoState(isVideoOn: boolean) {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
                JSON.stringify({
                    type: "peer-media-state",
                    peer_id: user?.user_id,
                    audio_muted: audioMutedRef.current,
                    video_enabled: isVideoOn,
                    is_screen_sharing: isScreenSharingRef.current,
                })
            );
            wsRef.current.send(
                JSON.stringify({
                    type: "peer-video-status",
                    peer_id: user?.user_id,
                    video_enabled: isVideoOn,
                })
            );
        }
    }

    function toggleAudio() {
        const tracks = localStreamRef.current?.getAudioTracks() ?? [];
        const nextMuteState = !audioMuted;
        tracks.forEach((tr) => { tr.enabled = !nextMuteState; });
        audioMutedRef.current = nextMuteState;
        setAudioMuted(nextMuteState);
        broadcastMuteState(nextMuteState);
    }

    async function toggleVideo() {
        if (videoMuted || callType === "audio") {
            try {
                let camStream: MediaStream;
                try {
                    camStream = await navigator.mediaDevices.getUserMedia({
                        video: {
                            ...(selectedCamId ? { deviceId: { exact: selectedCamId } } : {}),
                            width: { ideal: 1280 },
                            height: { ideal: 720 },
                            ...(isMobile && !selectedCamId ? { facingMode: "user" } : {}),
                        },
                    });
                } catch {
                    camStream = await navigator.mediaDevices.getUserMedia({
                        video: selectedCamId ? { deviceId: { exact: selectedCamId } } : true,
                    });
                }
                const newTrack = camStream.getVideoTracks()[0];
                cameraStreamRef.current = camStream;

                if (localStreamRef.current) {
                    localStreamRef.current.getVideoTracks().forEach((old) => {
                        localStreamRef.current?.removeTrack(old);
                    });
                    localStreamRef.current.addTrack(newTrack);
                    if (!isScreenSharingRef.current) {
                        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
                    }
                }

                if (!isScreenSharingRef.current) {
                    for (const [peerKey, pc] of Object.entries(peerConnectionsRef.current)) {
                        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
                        if (sender) {
                            sender.replaceTrack(newTrack).catch(() => { });
                        } else if (localStreamRef.current) {
                            pc.addTrack(newTrack, localStreamRef.current);
                            void sendOfferToPeer(peerKey, peerKey, pc, false);
                        }
                    }
                }

                callTypeRef.current = "video";
                videoMutedRef.current = false;
                setCallType("video");
                setVideoMuted(false);
                broadcastVideoState(true);
            } catch {
                setCallToast(t("call_cam_error", "Unable to access camera."));
            }
        } else {
            const tracks = localStreamRef.current?.getVideoTracks() ?? [];
            tracks.forEach((tr) => { tr.enabled = false; tr.stop(); });
            videoMutedRef.current = true;
            setVideoMuted(true);
            broadcastVideoState(false);
        }
    }

    async function handleSwitchMicrophone(deviceId: string) {
        setSelectedMicId(deviceId);
        if (view !== "call" || !localStreamRef.current) return;
        try {
            const st = await navigator.mediaDevices.getUserMedia({
                audio: {
                    deviceId: { exact: deviceId },
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });
            const newTrack = st.getAudioTracks()[0];
            if (!newTrack) return;
            newTrack.enabled = !audioMutedRef.current;

            localStreamRef.current.getAudioTracks().forEach((old) => {
                old.stop();
                localStreamRef.current?.removeTrack(old);
            });
            localStreamRef.current.addTrack(newTrack);
            setLocalStream(new MediaStream(localStreamRef.current.getTracks()));

            for (const pc of Object.values(peerConnectionsRef.current)) {
                const sender = pc.getSenders().find((s) => s.track?.kind === "audio");
                if (sender) {
                    await sender.replaceTrack(newTrack).catch(() => { });
                }
            }
            setCallToast(t("call_mic_switched", "Microphone updated"));
        } catch {
            setCallToast(t("call_device_switch_error", "Could not switch audio device."));
        }
    }

    async function handleSwitchCamera(deviceId: string) {
        setSelectedCamId(deviceId);
        if (view !== "call" || videoMutedRef.current || isScreenSharingRef.current) return;
        try {
            const st = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
            });
            const newTrack = st.getVideoTracks()[0];
            if (!newTrack) return;

            cameraStreamRef.current?.getVideoTracks().forEach((old) => old.stop());
            cameraStreamRef.current = st;

            if (localStreamRef.current) {
                localStreamRef.current.getVideoTracks().forEach((old) => {
                    old.stop();
                    localStreamRef.current?.removeTrack(old);
                });
                localStreamRef.current.addTrack(newTrack);
                setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
            }

            for (const pc of Object.values(peerConnectionsRef.current)) {
                const sender = pc.getSenders().find((s) => s.track?.kind === "video");
                if (sender) {
                    await sender.replaceTrack(newTrack).catch(() => { });
                }
            }
            setCallToast(t("call_cam_switched", "Camera updated"));
        } catch {
            setCallToast(t("call_cam_error", "Unable to access selected camera."));
        }
    }

    function toggleHandRaise() {
        const nextState = !isHandRaised;
        setIsHandRaised(nextState);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
                JSON.stringify({
                    type: "raise-hand",
                    peer_id: user?.user_id,
                    peer_name: user?.full_name,
                    raised: nextState,
                })
            );
        }
    }

    function sendEmojiReaction(emoji: string) {
        triggerFloatingEmoji(emoji);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: "emoji-reaction", emoji }));
        }
    }

    function triggerFloatingEmoji(emoji: string) {
        const id = Date.now() + Math.random();
        const left = Math.floor(Math.random() * 70) + 15;
        setFloatingEmojis((prev) => [...prev, { id, emoji, left }]);
        setTimeout(() => {
            setFloatingEmojis((prev) => prev.filter((item) => item.id !== id));
        }, 3500);
    }

    function hostMutePeer(targetPeerId: string) {
        if (wsRef.current?.readyState === WebSocket.OPEN && isActualHost) {
            wsRef.current.send(JSON.stringify({ type: "host-mute-peer", target_peer_id: targetPeerId }));
        }
    }

    function hostStopPeerVideo(targetPeerId: string) {
        if (wsRef.current?.readyState === WebSocket.OPEN && isActualHost) {
            wsRef.current.send(JSON.stringify({ type: "host-stop-video-peer", target_peer_id: targetPeerId }));
        }
    }

    function hostKickPeer(targetPeerId: string) {
        if (wsRef.current?.readyState === WebSocket.OPEN && isActualHost) {
            wsRef.current.send(JSON.stringify({ type: "host-kick-peer", target_peer_id: targetPeerId }));
        }
    }

    function hostTogglePeerScreenShare(targetPeerId: string, currentlyAllowed: boolean) {
        if (wsRef.current?.readyState !== WebSocket.OPEN || !isActualHost) return;
        wsRef.current.send(
            JSON.stringify({
                type: currentlyAllowed ? "host-revoke-screen-share" : "host-grant-screen-share",
                target_peer_id: targetPeerId,
            })
        );
    }

    async function toggleScreen() {
        if (!isActualHost && !canShareScreen) {
            const nowMs = Date.now();
            if (wsRef.current?.readyState === WebSocket.OPEN && nowMs - lastShareReqAtRef.current > 5000) {
                lastShareReqAtRef.current = nowMs;
                wsRef.current.send(JSON.stringify({ type: "request-screen-share" }));
                setCallToast(t("call_screen_share_request_sent", "Screen share request sent to the host."));
            } else {
                setCallToast(t("call_screen_share_not_allowed", "Waiting for the host to approve screen sharing."));
            }
            return;
        }

        if (isScreenSharingRef.current) {
            stopScreenShare(true);
            return;
        }

        if (typeof navigator.mediaDevices?.getDisplayMedia !== "function") {
            setCallToast(t("call_screen_share_unsupported", "Screen sharing is not supported on this mobile browser."));
            return;
        }

        try {
            const scrStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
            const scrTrack = scrStream.getVideoTracks()[0];
            screenStreamRef.current = scrStream;

            for (const [peerKey, pc] of Object.entries(peerConnectionsRef.current)) {
                const sender = pc.getSenders().find((s) => s.track?.kind === "video");
                if (sender) {
                    sender.replaceTrack(scrTrack).catch(() => { });
                } else if (localStreamRef.current) {
                    pc.addTrack(scrTrack, localStreamRef.current);
                    void sendOfferToPeer(peerKey, peerKey, pc, false);
                }
            }

            setLocalStream(scrStream);
            isScreenSharingRef.current = true;
            setIsScreenSharing(true);

            if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ type: "screen-share-started", sender_id: user?.user_id }));
                sendMyMediaState();
            }

            scrTrack.onended = () => {
                stopScreenShare(true);
            };
        } catch { }
    }

    const handleUnlockBlockedAudio = () => {
        setAudioBlocked(false);
        setAudioUnlockTick((n) => n + 1);
    };

    const handleAudioAutoplayBlocked = useCallback(() => {
        setAudioBlocked(true);
    }, []);

    async function startGroupConference(type: "video" | "audio") {
        setStarting(true);
        const roomId = `club-meeting-${String(user?.tenant_id ?? "general").toLowerCase()}`;
        try {
            await apiClient.post("/calling/initiate", { room_id: roomId, call_type: type });
            await initCall(roomId, true, type);
        } catch (e: unknown) {
            const err = e as { response?: { data?: { detail?: string } } };
            alert(err.response?.data?.detail ?? "Error starting meeting");
        } finally {
            setStarting(false);
        }
    }

    async function startSelectedGroupConference(type: "video" | "audio") {
        if (selectedGroupMemberIds.length === 0) {
            alert(t("call_select_at_least_one", "Please select at least one member to call."));
            return;
        }
        setGroupPickerOpen(false);
        setStarting(true);
        const roomId = `group-meeting-${String(user?.tenant_id ?? "general").toLowerCase()}-${Date.now()}`;
        try {
            await apiClient.post("/calling/initiate", {
                room_id: roomId,
                call_type: type,
                target_user_ids: selectedGroupMemberIds,
                meeting_title: groupCallTitle.trim() || undefined,
            });
            setSelectedGroupMemberIds([]);
            setGroupCallTitle("");
            await initCall(roomId, true, type);
        } catch (e: unknown) {
            const err = e as { response?: { data?: { detail?: string } } };
            alert(err.response?.data?.detail ?? "Error starting selected members call");
        } finally {
            setStarting(false);
        }
    }

    async function joinExistingGroupCall() {
        const roomId =
            activeCallInfo.room_id ||
            `club-meeting-${String(user?.tenant_id ?? "general").toLowerCase()}`;
        const targetType = activeCallInfo.call_type || "video";
        await initCall(roomId, false, targetType);
    }

    async function startDirectCall(target: DirectoryMember, type: "video" | "audio") {
        setMembersOpen(false);
        setStarting(true);
        const ids = [user?.user_id ?? "", target.id].sort();
        const roomId = `direct-${ids[0]}-${ids[1]}`;
        try {
            await apiClient.post("/calling/initiate", {
                room_id: roomId,
                call_type: type,
                target_user_id: target.id,
            });
            await initCall(roomId, true, type);
        } catch (e: unknown) {
            const err = e as { response?: { data?: { detail?: string } } };
            alert(err.response?.data?.detail ?? "Error calling member");
        } finally {
            setStarting(false);
        }
    }

    async function ringAbsentMemberToCurrentMeeting(target: DirectoryMember) {
        const currentRoom = currentRoomIdRef.current;
        if (!currentRoom) return;
        setRingingMemberId(target.id);
        try {
            await apiClient.post("/calling/initiate", {
                room_id: currentRoom,
                call_type: callType,
                target_user_id: target.id,
            });
            setTimeout(() => setRingingMemberId(null), 3500);
        } catch (e: unknown) {
            setRingingMemberId(null);
            const err = e as { response?: { data?: { detail?: string } } };
            alert(err.response?.data?.detail ?? "Error ringing member");
        }
    }

    const activeMemberIdsSet = new Set<string>([
        myUserIdLower,
        ...remoteParticipants.map((p) => p.peerId.toLowerCase()),
    ]);
    const absentMembersList = members.filter((m) => !activeMemberIdsSet.has(m.id.toLowerCase()));

    if (view === "connecting") {
        return (
            <Box sx={{ position: "fixed", inset: 0, bgcolor: "#0d0d0d", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 9999, gap: 3 }}>
                <CircularProgress size={64} sx={{ color: "primary.main" }} />
                <Typography variant="h6" sx={{ color: "white", fontWeight: 700 }}>{statusText}</Typography>
            </Box>
        );
    }

    if (view === "concluded") {
        return (
            <Box
                sx={{
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    p: 2.5,
                    background: "linear-gradient(155deg, #00122e 0%, #002F6C 60%, #001A3D 100%)",
                }}
            >
                <Paper
                    elevation={12}
                    sx={{
                        p: { xs: 4, sm: 5 },
                        width: "100%",
                        maxWidth: 420,
                        borderRadius: "28px",
                        textAlign: "center",
                        bgcolor: "rgba(255,255,255,0.06)",
                        backdropFilter: "blur(24px)",
                        border: "1.5px solid rgba(242, 169, 0, 0.45)",
                        boxShadow: "0 20px 60px rgba(0,0,0,0.65)",
                        color: "white",
                    }}
                >
                    <Box
                        sx={{
                            width: 84,
                            height: 84,
                            borderRadius: "50%",
                            bgcolor: "rgba(242, 169, 0, 0.15)",
                            border: "2px solid #F2A900",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            mx: "auto",
                            mb: 2.5,
                        }}
                    >
                        <CheckCircleIcon sx={{ fontSize: 48, color: "#F2A900" }} />
                    </Box>

                    <Typography variant="h5" sx={{ fontWeight: 900, mb: 1, letterSpacing: 0.5 }}>
                        {t("call_meeting_concluded_title", "Meeting Concluded")}
                    </Typography>

                    <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.78)", mb: 3.5, lineHeight: 1.6 }}>
                        {t(
                            "call_meeting_concluded_desc",
                            "The virtual club meeting has been officially concluded by the host. Thank you for your active participation!"
                        )}
                    </Typography>

                    <Button
                        fullWidth
                        variant="contained"
                        onClick={() => {
                            setView("lobby");
                            onBackRef.current();
                        }}
                        sx={{
                            minHeight: 52,
                            borderRadius: 3.5,
                            fontWeight: 900,
                            fontSize: "1rem",
                            bgcolor: "#002F6C",
                            border: "1.5px solid #F2A900",
                            color: "#F2A900",
                            boxShadow: "0 6px 20px rgba(0,0,0,0.4)",
                            "&:hover": { bgcolor: "#001A3D" },
                        }}
                    >
                        {t("call_return_dashboard", "Return to Dashboard")}
                    </Button>
                </Paper>
            </Box>
        );
    }

    if (view === "call") {
        const totalRemotes = remoteParticipants.length;
        const remotePresenter = remoteParticipants.find((p) => p.isScreenSharing);
        const hasActiveScreenShare = isScreenSharing || Boolean(remotePresenter);
        const pinnedRemote = pinnedPeerId
            ? remoteParticipants.find((p) => p.peerId.toLowerCase() === pinnedPeerId.toLowerCase()) || null
            : null;
        const isOneOnOneSpotlight = layoutMode === "auto" && totalRemotes === 1 && !hasActiveScreenShare && !pinnedRemote;
        const isPinnedSpotlight = Boolean(pinnedRemote) && !hasActiveScreenShare;
        const isVideoSession = callType === "video" && !videoMuted;
        const hasScreenSharePermission = isActualHost || canShareScreen;
        const showScreenShareButton = callType === "video" || hasScreenSharePermission;
        const activeShareRequest = isActualHost && screenShareRequests.length > 0 ? screenShareRequests[0] : null;
        const gridCfg = getSmartGridLayout(totalRemotes + 1, isMobile);

        return (
            <Box sx={{ position: "fixed", inset: 0, bgcolor: "#080e14", zIndex: 9999, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                {/* Top Navigation Bar */}
                <Box
                    sx={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        zIndex: 40,
                        pt: "max(14px, env(safe-area-inset-top, 14px))",
                        px: { xs: 1.5, sm: 2.5 },
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        pointerEvents: "none",
                        gap: 1,
                    }}
                >
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", pointerEvents: "auto" }}>
                        <Box
                            sx={{
                                bgcolor: "rgba(0, 0, 0, 0.65)",
                                backdropFilter: "blur(12px)",
                                border: "1.5px solid rgba(255, 255, 255, 0.2)",
                                px: 1.5,
                                py: 0.55,
                                borderRadius: 6,
                                display: "flex",
                                alignItems: "center",
                                gap: 0.9,
                                boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
                            }}
                        >
                            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#4CAF50", boxShadow: "0 0 8px #4CAF50" }} />
                            <AccessTimeIcon sx={{ color: "rgba(255,255,255,0.7)", fontSize: 16 }} />
                            <Typography sx={{ color: "white", fontWeight: 800, fontSize: "0.86rem", letterSpacing: 0.6, fontFamily: "monospace" }}>
                                {formatDuration(callDuration)}
                            </Typography>
                        </Box>

                        {isCallerWaiting && remoteParticipants.length === 0 && (
                            <Chip
                                icon={<NotificationsActiveIcon sx={{ color: "#F2A900 !important", fontSize: 16 }} />}
                                label={t("call_ringing_badge", "Ringing…")}
                                size="small"
                                sx={{
                                    bgcolor: "rgba(242, 169, 0, 0.2)",
                                    border: "1px solid rgba(242, 169, 0, 0.6)",
                                    color: "#F2A900",
                                    fontWeight: 800,
                                    backdropFilter: "blur(8px)",
                                }}
                            />
                        )}
                    </Stack>

                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", pointerEvents: "auto" }}>
                        {totalRemotes >= 1 && !hasActiveScreenShare && (
                            <Tooltip title={layoutMode === "gallery" ? t("call_speaker_view", "Spotlight View") : t("call_gallery_view", "Gallery View")}>
                                <IconButton
                                    onClick={() => {
                                        setPinnedPeerId(null);
                                        setLayoutMode((prev) => (prev === "auto" ? "gallery" : "auto"));
                                    }}
                                    sx={{
                                        bgcolor: layoutMode === "gallery" ? "#F2A900" : "rgba(0,0,0,0.65)",
                                        color: layoutMode === "gallery" ? "#002F6C" : "white",
                                        backdropFilter: "blur(8px)",
                                        border: "1px solid rgba(255,255,255,0.18)",
                                        "&:hover": { bgcolor: layoutMode === "gallery" ? "#d99800" : "rgba(0,0,0,0.85)" },
                                    }}
                                >
                                    <GridViewIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}

                        <Tooltip title={t("call_device_settings", "Audio & Video Settings")}>
                            <IconButton
                                onClick={() => setSettingsOpen(true)}
                                sx={{
                                    bgcolor: "rgba(0,0,0,0.65)",
                                    color: "white",
                                    backdropFilter: "blur(8px)",
                                    border: "1px solid rgba(255,255,255,0.18)",
                                    "&:hover": { bgcolor: "rgba(0,0,0,0.85)" },
                                }}
                            >
                                <SettingsIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>

                        <Button
                            variant="contained"
                            startIcon={<PeopleIcon sx={{ fontSize: { xs: 18, sm: 20 } }} />}
                            onClick={() => setDrawerOpen(true)}
                            sx={{
                                bgcolor: "rgba(0,0,0,0.65)",
                                color: "white",
                                fontWeight: 800,
                                borderRadius: 3,
                                backdropFilter: "blur(8px)",
                                border: "1px solid rgba(255,255,255,0.18)",
                                fontSize: { xs: "0.8rem", sm: "0.875rem" },
                                px: { xs: 1.3, sm: 2 },
                                py: 0.6,
                                "&:hover": { bgcolor: "rgba(0,0,0,0.85)" },
                            }}
                        >
                            {isMobile
                                ? `(${remoteParticipants.length + 1})`
                                : `${t("call_participants_btn", "Participants")} (${remoteParticipants.length + 1})`}
                        </Button>
                    </Stack>
                </Box>

                {/* Autoplay Unblock Pill */}
                {audioBlocked && (
                    <Box
                        sx={{
                            position: "absolute",
                            top: "max(68px, calc(env(safe-area-inset-top, 14px) + 52px))",
                            left: "50%",
                            transform: "translateX(-50%)",
                            zIndex: 56,
                        }}
                    >
                        <Button
                            variant="contained"
                            startIcon={<VolumeUpIcon />}
                            onClick={handleUnlockBlockedAudio}
                            sx={{
                                bgcolor: "#F2A900",
                                color: "#002F6C",
                                fontWeight: 900,
                                borderRadius: 6,
                                px: 2.5,
                                py: 1,
                                boxShadow: "0 10px 28px rgba(0,0,0,0.6)",
                                "&:hover": { bgcolor: "#d99800" },
                            }}
                        >
                            {t("call_tap_enable_audio", "Tap to Enable Call Audio")}
                        </Button>
                    </Box>
                )}

                {/* Host Screen Share Request Prompt Card */}
                {activeShareRequest && (
                    <Box
                        sx={{
                            position: "absolute",
                            top: audioBlocked
                                ? "max(122px, calc(env(safe-area-inset-top, 14px) + 106px))"
                                : "max(68px, calc(env(safe-area-inset-top, 14px) + 52px))",
                            left: "50%",
                            transform: "translateX(-50%)",
                            zIndex: 55,
                            width: { xs: "92%", sm: 440 },
                        }}
                    >
                        <Paper
                            elevation={10}
                            sx={{
                                p: 1.6,
                                borderRadius: 3,
                                bgcolor: "#002F6C",
                                color: "#FFFFFF",
                                border: "2px solid #F2A900",
                                boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 1.5,
                                flexWrap: "wrap",
                            }}
                        >
                            <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", flex: 1, minWidth: 180 }}>
                                <PresentToAllIcon sx={{ color: "#F2A900", fontSize: 26 }} />
                                <Typography variant="body2" sx={{ fontWeight: 800 }}>
                                    {activeShareRequest.requesterName}{" "}
                                    {t("call_request_share_msg", "is asking to share their screen")}
                                </Typography>
                            </Stack>
                            <Stack direction="row" spacing={1}>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={() =>
                                        setScreenShareRequests((prev) =>
                                            prev.filter((r) => r.requesterId !== activeShareRequest.requesterId)
                                        )
                                    }
                                    sx={{ color: "rgba(255,255,255,0.85)", borderColor: "rgba(255,255,255,0.35)", fontWeight: 800, textTransform: "none" }}
                                >
                                    {t("call_dismiss_btn", "Dismiss")}
                                </Button>
                                <Button
                                    size="small"
                                    variant="contained"
                                    onClick={() => hostTogglePeerScreenShare(activeShareRequest.requesterId, false)}
                                    sx={{
                                        bgcolor: "#F2A900",
                                        color: "#002F6C",
                                        fontWeight: 900,
                                        textTransform: "none",
                                        "&:hover": { bgcolor: "#d99800" },
                                    }}
                                >
                                    {t("call_allow_btn", "Allow")}
                                </Button>
                            </Stack>
                        </Paper>
                    </Box>
                )}

                {/* ================= STAGE LAYOUT ENGINE ================= */}
                {hasActiveScreenShare || isPinnedSpotlight ? (
                    /* STAGE MODE: Screen Share OR Pinned Spotlight + Filmstrip */
                    <Box
                        sx={{
                            flex: 1,
                            width: "100%",
                            height: "100%",
                            pt: "max(64px, env(safe-area-inset-top, 64px))",
                            pb: "115px",
                            px: { xs: 1, sm: 2 },
                            display: "flex",
                            flexDirection: "column",
                            gap: 1.5,
                        }}
                    >
                        <Box sx={{ flex: 1, width: "100%", minHeight: 0 }}>
                            {isScreenSharing ? (
                                <ParticipantVideoTile
                                    peerName={`${user?.full_name} (${t("call_sharing_screen", "Sharing Screen")})`}
                                    peerRole={user?.role || "MEMBER"}
                                    stream={localStream}
                                    isAudioMuted={audioMuted}
                                    isVideoEnabled
                                    isLocal
                                    isScreenShare
                                    isHostBadge={isActualHost}
                                    callType="video"
                                />
                            ) : remotePresenter ? (
                                <ParticipantVideoTile
                                    peerName={`${remotePresenter.peerName} (${t("call_sharing_screen", "Sharing Screen")})`}
                                    peerRole={remotePresenter.peerRole}
                                    stream={remotePresenter.stream}
                                    isAudioMuted={remotePresenter.audioMuted}
                                    isVideoEnabled={remotePresenter.videoEnabled}
                                    isScreenShare
                                    isHostBadge={Boolean(remotePresenter.isHost || (roomHostId && remotePresenter.peerId.toLowerCase() === roomHostId))}
                                    callType="video"
                                    audioUnlockTick={audioUnlockTick}
                                    selectedSpeakerId={selectedSpeakerId}
                                    onAudioAutoplayBlocked={handleAudioAutoplayBlocked}
                                />
                            ) : (
                                pinnedRemote && (
                                    <ParticipantVideoTile
                                        peerName={pinnedRemote.peerName}
                                        peerRole={pinnedRemote.peerRole}
                                        stream={pinnedRemote.stream}
                                        isAudioMuted={pinnedRemote.audioMuted}
                                        isVideoEnabled={pinnedRemote.videoEnabled}
                                        isPinned
                                        onTogglePin={() => setPinnedPeerId(null)}
                                        isSpeaking={activeSpeakerId === pinnedRemote.peerId.toLowerCase()}
                                        isHostBadge={Boolean(pinnedRemote.isHost || (roomHostId && pinnedRemote.peerId.toLowerCase() === roomHostId))}
                                        hasHandRaised={Boolean(raisedHands[pinnedRemote.peerId])}
                                        callType={callType}
                                        audioUnlockTick={audioUnlockTick}
                                        selectedSpeakerId={selectedSpeakerId}
                                        onAudioAutoplayBlocked={handleAudioAutoplayBlocked}
                                    />
                                )
                            )}
                        </Box>

                        <Box
                            sx={{
                                height: { xs: 98, sm: 118 },
                                width: "100%",
                                display: "flex",
                                gap: 1.2,
                                overflowX: "auto",
                                py: 0.4,
                            }}
                        >
                            <Box sx={{ width: { xs: 118, sm: 156 }, flexShrink: 0, height: "100%" }}>
                                <ParticipantVideoTile
                                    peerName={user?.full_name || t("call_you_label", "You")}
                                    peerRole={user?.role || "MEMBER"}
                                    stream={isScreenSharing ? cameraStreamRef.current : localStream}
                                    isAudioMuted={audioMuted}
                                    isVideoEnabled={!videoMuted && callType === "video"}
                                    isLocal
                                    compact
                                    isSpeaking={activeSpeakerId === myUserIdLower}
                                    isHostBadge={isActualHost}
                                    callType={callType}
                                />
                            </Box>

                            {remoteParticipants
                                .filter((p) => {
                                    if (remotePresenter) return p.peerId !== remotePresenter.peerId;
                                    if (pinnedRemote) return p.peerId !== pinnedRemote.peerId;
                                    return true;
                                })
                                .map((peer) => (
                                    <Box
                                        key={peer.peerId}
                                        onClick={() => {
                                            if (!hasActiveScreenShare) setPinnedPeerId(peer.peerId);
                                        }}
                                        sx={{ width: { xs: 118, sm: 156 }, flexShrink: 0, height: "100%", cursor: !hasActiveScreenShare ? "pointer" : "default" }}
                                    >
                                        <ParticipantVideoTile
                                            peerName={peer.peerName}
                                            peerRole={peer.peerRole}
                                            stream={peer.stream}
                                            isAudioMuted={peer.audioMuted}
                                            isVideoEnabled={peer.videoEnabled}
                                            compact
                                            isSpeaking={activeSpeakerId === peer.peerId.toLowerCase()}
                                            isHostBadge={Boolean(peer.isHost || (roomHostId && peer.peerId.toLowerCase() === roomHostId))}
                                            callType={callType}
                                            audioUnlockTick={audioUnlockTick}
                                            selectedSpeakerId={selectedSpeakerId}
                                            onAudioAutoplayBlocked={handleAudioAutoplayBlocked}
                                        />
                                    </Box>
                                ))}
                        </Box>
                    </Box>
                ) : isOneOnOneSpotlight ? (
                    /* 1-ON-1 SPOTLIGHT: Full-stage Remote + Floating Corner Self-View PiP */
                    <Box
                        sx={{
                            flex: 1,
                            width: "100%",
                            height: "100%",
                            pt: "max(64px, env(safe-area-inset-top, 64px))",
                            pb: "115px",
                            px: { xs: 1, sm: 2 },
                            position: "relative",
                            display: "flex",
                        }}
                    >
                        <Box sx={{ flex: 1, width: "100%", height: "100%", minHeight: 0 }}>
                            <ParticipantVideoTile
                                peerName={remoteParticipants[0].peerName}
                                peerRole={remoteParticipants[0].peerRole}
                                stream={remoteParticipants[0].stream}
                                isAudioMuted={remoteParticipants[0].audioMuted}
                                isVideoEnabled={remoteParticipants[0].videoEnabled}
                                isSpeaking={activeSpeakerId === remoteParticipants[0].peerId.toLowerCase()}
                                isHostBadge={Boolean(
                                    remoteParticipants[0].isHost ||
                                    (roomHostId && remoteParticipants[0].peerId.toLowerCase() === roomHostId)
                                )}
                                hasHandRaised={Boolean(raisedHands[remoteParticipants[0].peerId])}
                                callType={callType}
                                audioUnlockTick={audioUnlockTick}
                                selectedSpeakerId={selectedSpeakerId}
                                onAudioAutoplayBlocked={handleAudioAutoplayBlocked}
                            />
                        </Box>

                        {/* Floating Self-View Window (Mobile: Top Right to prevent Emoji overlap | Desktop: Bottom Right) */}
                        {!hideSelfPip ? (
                            <Box
                                sx={{
                                    position: "absolute",
                                    top: { xs: "max(72px, calc(env(safe-area-inset-top, 14px) + 52px))", sm: "auto" },
                                    right: { xs: 12, sm: 28 },
                                    bottom: { xs: "auto", sm: 136 },
                                    width: { xs: 104, sm: 180 },
                                    height: { xs: 142, sm: 124 },
                                    zIndex: 28,
                                    borderRadius: "16px",
                                    boxShadow: "0 12px 32px rgba(0,0,0,0.65)",
                                }}
                            >
                                <ParticipantVideoTile
                                    peerName={user?.full_name || t("call_you_label", "You")}
                                    peerRole={user?.role || "MEMBER"}
                                    stream={localStream}
                                    isAudioMuted={audioMuted}
                                    isVideoEnabled={!videoMuted && callType === "video"}
                                    isLocal
                                    compact
                                    isSpeaking={activeSpeakerId === myUserIdLower}
                                    isHostBadge={isActualHost}
                                    hasHandRaised={isHandRaised}
                                    callType={callType}
                                />
                                <Tooltip title={t("call_hide_self_view", "Minimize Self View")}>
                                    <IconButton
                                        size="small"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setHideSelfPip(true);
                                        }}
                                        sx={{
                                            position: "absolute",
                                            top: 6,
                                            right: 6,
                                            bgcolor: "rgba(0,0,0,0.7)",
                                            color: "white",
                                            width: 22,
                                            height: 22,
                                            p: 0,
                                            zIndex: 30,
                                            backdropFilter: "blur(4px)",
                                            "&:hover": { bgcolor: "rgba(0,0,0,0.95)" },
                                        }}
                                    >
                                        <CloseIcon sx={{ fontSize: 13 }} />
                                    </IconButton>
                                </Tooltip>
                            </Box>
                        ) : (
                            /* Re-open Self View Button (Mobile: Top Right | Desktop: Bottom Right) */
                            <Button
                                size="small"
                                variant="contained"
                                startIcon={<VideocamIcon sx={{ fontSize: 16 }} />}
                                onClick={() => setHideSelfPip(false)}
                                sx={{
                                    position: "absolute",
                                    top: { xs: "max(72px, calc(env(safe-area-inset-top, 14px) + 52px))", sm: "auto" },
                                    right: { xs: 12, sm: 28 },
                                    bottom: { xs: "auto", sm: 136 },
                                    zIndex: 35,
                                    pointerEvents: "auto",
                                    bgcolor: "rgba(0, 47, 108, 0.95)",
                                    border: "1.5px solid #F2A900",
                                    color: "#F2A900",
                                    fontWeight: 900,
                                    borderRadius: 3,
                                    fontSize: "0.76rem",
                                    textTransform: "none",
                                    backdropFilter: "blur(8px)",
                                    boxShadow: "0 6px 20px rgba(0,0,0,0.65)",
                                    "&:hover": { bgcolor: "#001a3d" },
                                }}
                            >
                                {t("call_show_self_pip", "Show Self")}
                            </Button>
                        )}
                    </Box>
                ) : (
                    /* SMART PROPORTIONAL GALLERY GRID */
                    <Box
                        sx={{
                            flex: 1,
                            width: "100%",
                            height: "100%",
                            pt: "max(64px, env(safe-area-inset-top, 64px))",
                            pb: "115px",
                            px: { xs: 1, sm: 2 },
                            display: "grid",
                            gridTemplateColumns: gridCfg.columns,
                            gridTemplateRows: gridCfg.rows,
                            gap: { xs: 1, sm: 1.5 },
                            overflowY: gridCfg.rows === "auto" ? "auto" : "hidden",
                            maxWidth: gridCfg.singleCentered ? 960 : "100%",
                            mx: "auto",
                        }}
                    >
                        <Box sx={{ minHeight: gridCfg.rows === "auto" ? { xs: 180, sm: 220 } : 0, height: "100%" }}>
                            <ParticipantVideoTile
                                peerName={user?.full_name || t("call_you_label", "You")}
                                peerRole={user?.role || "MEMBER"}
                                stream={localStream}
                                isAudioMuted={audioMuted}
                                isVideoEnabled={!videoMuted && callType === "video"}
                                isLocal
                                isSpeaking={activeSpeakerId === myUserIdLower}
                                isHostBadge={isActualHost}
                                hasHandRaised={isHandRaised}
                                callType={callType}
                            />
                        </Box>

                        {remoteParticipants.map((peer) => (
                            <Box
                                key={peer.peerId}
                                sx={{ minHeight: gridCfg.rows === "auto" ? { xs: 180, sm: 220 } : 0, height: "100%" }}
                            >
                                <ParticipantVideoTile
                                    peerName={peer.peerName}
                                    peerRole={peer.peerRole}
                                    stream={peer.stream}
                                    isAudioMuted={peer.audioMuted}
                                    isVideoEnabled={peer.videoEnabled}
                                    isSpeaking={activeSpeakerId === peer.peerId.toLowerCase()}
                                    onTogglePin={
                                        totalRemotes >= 2
                                            ? () => setPinnedPeerId((cur) => (cur === peer.peerId ? null : peer.peerId))
                                            : undefined
                                    }
                                    isHostBadge={Boolean(peer.isHost || (roomHostId && peer.peerId.toLowerCase() === roomHostId))}
                                    hasHandRaised={Boolean(raisedHands[peer.peerId])}
                                    callType={callType}
                                    audioUnlockTick={audioUnlockTick}
                                    selectedSpeakerId={selectedSpeakerId}
                                    onAudioAutoplayBlocked={handleAudioAutoplayBlocked}
                                />
                            </Box>
                        ))}
                    </Box>
                )}

                {/* Floating Emojis */}
                {isVideoSession &&
                    floatingEmojis.map((item) => (
                        <Box
                            key={item.id}
                            sx={{
                                position: "absolute",
                                bottom: 160,
                                left: `${item.left}%`,
                                fontSize: "2.5rem",
                                zIndex: 40,
                                animation: "floatUp 3s ease-out forwards",
                                "@keyframes floatUp": {
                                    "0%": { transform: "translateY(0px) scale(0.6)", opacity: 1 },
                                    "100%": { transform: "translateY(-350px) scale(1.4)", opacity: 0 },
                                },
                            }}
                        >
                            {item.emoji}
                        </Box>
                    ))}

                {/* Bottom Control Bar */}
                <Box
                    sx={{
                        position: "absolute",
                        bottom: 0,
                        left: 0,
                        right: 0,
                        zIndex: 30,
                        pb: "max(20px, env(safe-area-inset-bottom, 18px))",
                        pt: 1.5,
                        px: 1.5,
                        background: "linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.6) 70%, transparent 100%)",
                    }}
                >
                    <Stack spacing={1.5} sx={{ alignItems: "center" }}>
                        {isVideoSession && (
                            <Stack
                                direction="row"
                                spacing={1}
                                sx={{
                                    bgcolor: "rgba(255,255,255,0.14)",
                                    px: 2,
                                    py: 0.4,
                                    borderRadius: 6,
                                    backdropFilter: "blur(8px)",
                                    border: "1.5px solid rgba(255,255,255,0.15)",
                                }}
                            >
                                {["👍", "❤️", "👏", "😂"].map((emoji) => (
                                    <IconButton
                                        key={emoji}
                                        onClick={() => sendEmojiReaction(emoji)}
                                        sx={{
                                            fontSize: "1.35rem",
                                            p: 0.8,
                                            transition: "transform 0.15s",
                                            "&:hover": { transform: "scale(1.25)" },
                                        }}
                                    >
                                        {emoji}
                                    </IconButton>
                                ))}
                            </Stack>
                        )}

                        <Stack direction="row" spacing={{ xs: 1.2, sm: 2.8 }} sx={{ justifyContent: "center", alignItems: "center" }}>
                            <ControlBtn
                                active={audioMuted}
                                label={audioMuted ? t("call_unmute_short", "Unmute") : t("call_mute_short", "Mute")}
                                onClick={toggleAudio}
                            >
                                {audioMuted ? <MicOffIcon /> : <MicIcon />}
                            </ControlBtn>

                            <ControlBtn
                                active={videoMuted || callType === "audio"}
                                label={
                                    videoMuted || callType === "audio"
                                        ? t("call_cam_on_short", "Cam On")
                                        : t("call_cam_off_short", "Cam Off")
                                }
                                onClick={toggleVideo}
                            >
                                {videoMuted || callType === "audio" ? <VideocamOffIcon /> : <VideocamIcon />}
                            </ControlBtn>

                            {isVideoSession && (
                                <ControlBtn
                                    active={isHandRaised}
                                    activeColor="warning.main"
                                    label={
                                        isHandRaised
                                            ? t("call_lower_hand", "Lower Hand")
                                            : t("call_raise_hand", "Raise Hand")
                                    }
                                    onClick={toggleHandRaise}
                                >
                                    {isHandRaised ? <PanToolIcon /> : <PanToolOutlinedIcon />}
                                </ControlBtn>
                            )}

                            {showScreenShareButton && (
                                <ControlBtn
                                    active={isScreenSharing}
                                    activeColor="info.main"
                                    dimmed={!hasScreenSharePermission}
                                    label={
                                        isScreenSharing
                                            ? t("call_stop_share", "Stop Share")
                                            : t("call_share_screen", "Share")
                                    }
                                    onClick={toggleScreen}
                                >
                                    {isScreenSharing ? <StopScreenShareIcon /> : <PresentToAllIcon />}
                                </ControlBtn>
                            )}

                            <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5 }}>
                                <IconButton
                                    onClick={handleHangUpButtonClick}
                                    sx={{
                                        width: { xs: 50, sm: 58 },
                                        height: { xs: 50, sm: 58 },
                                        bgcolor: "#f44336",
                                        color: "white",
                                        boxShadow: "0 4px 14px rgba(244, 67, 54, 0.5)",
                                        "&:hover": { bgcolor: "#c62828" },
                                    }}
                                >
                                    <CallEndIcon sx={{ fontSize: { xs: 24, sm: 28 } }} />
                                </IconButton>
                                <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", fontSize: "0.65rem", fontWeight: 700 }}>
                                    {isActualHost ? t("call_end_meeting", "End / Leave") : t("call_leave_meeting", "Leave")}
                                </Typography>
                            </Box>
                        </Stack>
                    </Stack>
                </Box>

                {/* In-Call Audio / Video Device Switcher & Mic Meter Modal */}
                <Dialog
                    open={settingsOpen}
                    onClose={() => setSettingsOpen(false)}
                    maxWidth="xs"
                    fullWidth
                    sx={{ zIndex: 10003, "& .MuiDialog-paper": { borderRadius: 3.5, m: 2 } }}
                >
                    <DialogTitle sx={{ fontWeight: 900, display: "flex", alignItems: "center", gap: 1 }}>
                        <SettingsIcon color="primary" />
                        <span>{t("call_device_settings", "Audio & Video Settings")}</span>
                    </DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={2.2}>
                            <Box>
                                <TextField
                                    select
                                    fullWidth
                                    size="small"
                                    label={t("call_select_mic", "Microphone")}
                                    value={selectedMicId}
                                    onChange={(e) => void handleSwitchMicrophone(e.target.value)}
                                >
                                    {audioInputs.map((d, idx) => (
                                        <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                                            {d.label || `Microphone ${idx + 1}`}
                                        </MenuItem>
                                    ))}
                                </TextField>

                                <Box sx={{ mt: 1 }}>
                                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: "block", mb: 0.4 }}>
                                        {t("call_mic_input_level", "Microphone Input Level")}{audioMuted ? ` (${t("call_muted_badge", "Muted")})` : ""}
                                    </Typography>
                                    <LinearProgress
                                        variant="determinate"
                                        value={audioMuted ? 0 : micLevel}
                                        color={micLevel > 10 ? "success" : "primary"}
                                        sx={{ height: 8, borderRadius: 4 }}
                                    />
                                </Box>
                            </Box>

                            <TextField
                                select
                                fullWidth
                                size="small"
                                label={t("call_select_camera", "Camera")}
                                value={selectedCamId}
                                onChange={(e) => void handleSwitchCamera(e.target.value)}
                            >
                                {videoInputs.map((d, idx) => (
                                    <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                                        {d.label || `Camera ${idx + 1}`}
                                    </MenuItem>
                                ))}
                            </TextField>

                            {audioOutputs.length > 0 && (
                                <TextField
                                    select
                                    fullWidth
                                    size="small"
                                    label={t("call_select_speaker", "Speaker / Headphones")}
                                    value={selectedSpeakerId}
                                    onChange={(e) => setSelectedSpeakerId(e.target.value)}
                                >
                                    {audioOutputs.map((d, idx) => (
                                        <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                                            {d.label || `Speaker ${idx + 1}`}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}

                            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                                <Typography variant="caption" sx={{ fontWeight: 800, display: "block" }}>
                                    {t("call_network_diag_title", "Network & VPN Relay Status")}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {hasDedicatedTurn
                                        ? t("call_turn_dedicated_ok", "Dedicated encrypted TLS/TCP relay active for VPN & firewalls.")
                                        : t("call_turn_fallback_note", "Using public relay fallback. Configure Cloudflare/Metered TURN on server for heavy VPN traffic.")}
                                </Typography>
                            </Paper>
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button onClick={() => setSettingsOpen(false)} fullWidth variant="contained" sx={{ fontWeight: 800 }}>
                            {t("done_btn", "Done")}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Non-blocking Call Toast */}
                <Snackbar
                    open={Boolean(callToast)}
                    autoHideDuration={3500}
                    onClose={() => setCallToast(null)}
                    message={callToast}
                    anchorOrigin={{ vertical: "top", horizontal: "center" }}
                    sx={{ zIndex: 10005 }}
                />

                {/* Host Exit Confirmation Dialog */}
                <Dialog
                    open={hostExitDialogOpen}
                    onClose={() => setHostExitDialogOpen(false)}
                    maxWidth="xs"
                    fullWidth
                    sx={{ zIndex: 10002, "& .MuiDialog-paper": { borderRadius: 3.5, m: 2 } }}
                >
                    <DialogTitle sx={{ fontWeight: 900 }}>
                        {t("call_host_exit_title", "Leave or End Meeting?")}
                    </DialogTitle>
                    <DialogContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: remoteParticipants.length > 0 ? 2 : 0 }}>
                            {t(
                                "call_host_exit_desc",
                                "You are the host of this call. You can end the call for everyone or leave and assign a temporary host (your host role will automatically return if you rejoin)."
                            )}
                        </Typography>

                        {remoteParticipants.length > 0 && (
                            <TextField
                                select
                                fullWidth
                                size="small"
                                label={t("call_assign_new_host_label", "Assign Temporary Host (if leaving)")}
                                value={selectedNewHostId}
                                onChange={(e) => setSelectedNewHostId(e.target.value)}
                            >
                                {remoteParticipants.map((p) => (
                                    <MenuItem key={p.peerId} value={p.peerId}>
                                        {p.peerName} ({p.peerRole})
                                    </MenuItem>
                                ))}
                            </TextField>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ flexDirection: "column", gap: 1, p: 2 }}>
                        <Button
                            fullWidth
                            variant="contained"
                            color="error"
                            onClick={() => handleExplicitHangUp(true)}
                            sx={{ fontWeight: 900, minHeight: 46, borderRadius: 2.5 }}
                        >
                            {t("call_end_for_everyone", "End Meeting for Everyone")}
                        </Button>
                        <Button
                            fullWidth
                            variant="outlined"
                            color="primary"
                            onClick={() => handleExplicitHangUp(false, selectedNewHostId || undefined)}
                            sx={{ fontWeight: 800, minHeight: 46, borderRadius: 2.5 }}
                        >
                            {remoteParticipants.length > 0
                                ? t("call_leave_assign_host", "Leave & Assign Temporary Host")
                                : t("call_leave_keep_open", "Leave Meeting (Keep Open)")}
                        </Button>
                        <Button
                            fullWidth
                            onClick={() => setHostExitDialogOpen(false)}
                            sx={{ fontWeight: 700 }}
                        >
                            {t("cancel_btn", "Cancel")}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Participants Drawer */}
                <Drawer
                    anchor="right"
                    open={drawerOpen}
                    onClose={() => setDrawerOpen(false)}
                    sx={{
                        zIndex: 10001,
                        "& .MuiDrawer-paper": {
                            width: { xs: "88vw", sm: 400, md: 450 },
                            maxWidth: 460,
                            p: { xs: 2.2, sm: 3 },
                            bgcolor: "#0d1b2a",
                            color: "white",
                            borderLeft: "1.5px solid rgba(242, 169, 0, 0.35)",
                        },
                    }}
                >
                    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                            <Typography variant="h6" sx={{ fontWeight: 900, color: "white", fontSize: { xs: "1.1rem", sm: "1.25rem" } }}>
                                👥 {t("call_participants_drawer_title", "Meeting Participants")}
                            </Typography>
                            <Chip
                                label={`${remoteParticipants.length + 1} ${t("call_online_badge", "Online")}`}
                                color="success"
                                size="small"
                                sx={{ fontWeight: 800, height: 24 }}
                            />
                        </Stack>
                        <Divider sx={{ mb: 2, borderColor: "rgba(255,255,255,0.15)" }} />

                        <List sx={{ flex: 1, overflowY: "auto", p: 0 }}>
                            <Paper
                                elevation={2}
                                sx={{
                                    p: 1.8,
                                    mb: 1.8,
                                    borderRadius: 3.5,
                                    bgcolor: "rgba(255, 255, 255, 0.08)",
                                    border: "1.5px solid #F2A900",
                                    color: "white",
                                }}
                            >
                                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
                                        <Avatar sx={{ bgcolor: "#002F6C", color: "#F2A900", border: "1.5px solid #F2A900", fontWeight: 800 }}>
                                            {user?.full_name?.charAt(0)}
                                        </Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Stack direction="row" spacing={0.8} sx={{ alignItems: "center" }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "white" }} noWrap>
                                                    {user?.full_name} ({t("call_you_label", "You")})
                                                </Typography>
                                                {isActualHost && (
                                                    <Chip
                                                        label={t("call_host_badge", "Host")}
                                                        size="small"
                                                        sx={{ height: 18, fontSize: "0.62rem", fontWeight: 900, bgcolor: "#F2A900", color: "#002F6C" }}
                                                    />
                                                )}
                                            </Stack>
                                            <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.7)", fontWeight: 700 }}>
                                                {user?.role}
                                            </Typography>
                                        </Box>
                                    </Stack>

                                    <Stack direction="row" spacing={0.8} sx={{ alignItems: "center" }}>
                                        {audioMuted ? (
                                            <Chip icon={<MicOffIcon sx={{ fontSize: 13, color: "white !important" }} />} label={t("call_muted_badge", "Muted")} size="small" sx={{ bgcolor: "#d32f2f", color: "white", height: 22, fontSize: "0.68rem", fontWeight: 800 }} />
                                        ) : (
                                            <Chip icon={<MicIcon sx={{ fontSize: 13, color: "white !important" }} />} label={t("call_mic_on_badge", "Mic On")} size="small" sx={{ bgcolor: "#2e7d32", color: "white", height: 22, fontSize: "0.68rem", fontWeight: 800 }} />
                                        )}
                                    </Stack>
                                </Stack>
                            </Paper>

                            {remoteParticipants.map((peer) => {
                                const peerLower = peer.peerId.toLowerCase();
                                const peerIsHost = Boolean(peer.isHost || (roomHostId && peerLower === roomHostId));
                                const peerCanShare = peerIsHost || screenShareAllowedIds.includes(peerLower);

                                return (
                                    <Paper
                                        key={peer.peerId}
                                        elevation={1}
                                        sx={{
                                            p: 1.8,
                                            mb: 1.8,
                                            borderRadius: 3.5,
                                            bgcolor: "rgba(255, 255, 255, 0.04)",
                                            border: "1px solid rgba(255, 255, 255, 0.12)",
                                            color: "white",
                                        }}
                                    >
                                        <Stack spacing={1.2}>
                                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                                                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0, flex: 1 }}>
                                                    <Avatar sx={{ bgcolor: "#1565C0", color: "white", fontWeight: 800 }}>
                                                        {peer.peerName.charAt(0)}
                                                    </Avatar>
                                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                                        <Stack direction="row" spacing={0.8} sx={{ alignItems: "center" }}>
                                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "white" }} noWrap>
                                                                {peer.peerName}
                                                            </Typography>
                                                            {peerIsHost && (
                                                                <Chip
                                                                    label={t("call_host_badge", "Host")}
                                                                    size="small"
                                                                    sx={{ height: 18, fontSize: "0.62rem", fontWeight: 900, bgcolor: "#F2A900", color: "#002F6C" }}
                                                                />
                                                            )}
                                                        </Stack>
                                                        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.65)", fontWeight: 700 }}>
                                                            {peer.peerRole}
                                                        </Typography>
                                                    </Box>
                                                </Stack>

                                                <Stack direction="row" spacing={0.6} sx={{ alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                                                    {peerCanShare && !peerIsHost && (
                                                        <Chip
                                                            label={t("call_can_share_badge", "Can Share")}
                                                            size="small"
                                                            sx={{ bgcolor: "rgba(41, 182, 246, 0.25)", color: "#4FC3F7", height: 22, fontSize: "0.65rem", fontWeight: 800 }}
                                                        />
                                                    )}
                                                    {peer.audioMuted && (
                                                        <Chip icon={<MicOffIcon sx={{ fontSize: 13, color: "white !important" }} />} label={t("call_muted_badge", "Muted")} size="small" sx={{ bgcolor: "#d32f2f", color: "white", height: 22, fontSize: "0.68rem", fontWeight: 800 }} />
                                                    )}
                                                </Stack>
                                            </Stack>

                                            {isActualHost && !peerIsHost && (
                                                <Stack direction="row" spacing={0.8} sx={{ pt: 0.8, borderTop: "1px solid rgba(255,255,255,0.08)", justifyContent: "flex-end", flexWrap: "wrap", gap: 0.6 }}>
                                                    <Tooltip
                                                        title={
                                                            peerCanShare
                                                                ? t("call_revoke_share_btn", "Revoke Share")
                                                                : t("call_grant_share_btn", "Allow Share")
                                                        }
                                                    >
                                                        <Button
                                                            size="small"
                                                            variant={peerCanShare ? "contained" : "outlined"}
                                                            color="info"
                                                            onClick={() => hostTogglePeerScreenShare(peer.peerId, peerCanShare)}
                                                            startIcon={peerCanShare ? <StopScreenShareIcon /> : <PresentToAllIcon />}
                                                            sx={{ fontSize: "0.7rem", fontWeight: 800, textTransform: "none", py: 0.3 }}
                                                        >
                                                            {peerCanShare
                                                                ? t("call_revoke_share_btn", "Revoke Share")
                                                                : t("call_grant_share_btn", "Allow Share")}
                                                        </Button>
                                                    </Tooltip>

                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        color={peer.audioMuted ? "inherit" : "warning"}
                                                        onClick={() => hostMutePeer(peer.peerId)}
                                                        disabled={peer.audioMuted}
                                                        startIcon={peer.audioMuted ? <MicOffIcon /> : <VolumeOffIcon />}
                                                        sx={{ fontSize: "0.7rem", fontWeight: 800, textTransform: "none", py: 0.3 }}
                                                    >
                                                        {peer.audioMuted ? t("call_muted_badge", "Muted") : t("call_mute_mic_btn", "Mute Mic")}
                                                    </Button>

                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        color={peer.videoEnabled ? "info" : "inherit"}
                                                        onClick={() => hostStopPeerVideo(peer.peerId)}
                                                        disabled={!peer.videoEnabled}
                                                        startIcon={<VideocamOffIcon />}
                                                        sx={{ fontSize: "0.7rem", fontWeight: 800, textTransform: "none", py: 0.3 }}
                                                    >
                                                        {t("call_stop_cam_btn", "Stop Cam")}
                                                    </Button>

                                                    <Button
                                                        size="small"
                                                        variant="contained"
                                                        color="error"
                                                        onClick={() => hostKickPeer(peer.peerId)}
                                                        startIcon={<PersonRemoveIcon />}
                                                        sx={{ fontSize: "0.7rem", fontWeight: 800, textTransform: "none", py: 0.3 }}
                                                    >
                                                        {t("call_kick_btn", "Kick")}
                                                    </Button>
                                                </Stack>
                                            )}
                                        </Stack>
                                    </Paper>
                                );
                            })}
                        </List>

                        {isActualHost && (
                            <>
                                <Divider sx={{ my: 1.5, borderColor: "rgba(255,255,255,0.15)" }} />
                                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1.2 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "rgba(255,255,255,0.85)" }}>
                                        {t("call_invite_ring_heading", "Invite / Ring Club Member:")}
                                    </Typography>
                                    <Chip
                                        label={`${absentMembersList.length} ${t("call_not_in_call", "Not In Call")}`}
                                        size="small"
                                        sx={{ bgcolor: "rgba(255,255,255,0.12)", color: "white", fontSize: "0.7rem", height: 20 }}
                                    />
                                </Stack>

                                <List dense sx={{ maxHeight: 180, overflowY: "auto", p: 0 }}>
                                    {absentMembersList.length === 0 ? (
                                        <Box sx={{ p: 2, textAlign: "center", bgcolor: "rgba(46, 125, 50, 0.15)", borderRadius: 2 }}>
                                            <Typography variant="caption" sx={{ color: "#81C784", fontWeight: 800 }}>
                                                {t("call_all_joined", "All club members have joined the meeting!")}
                                            </Typography>
                                        </Box>
                                    ) : (
                                        absentMembersList.map((m) => {
                                            const isRinging = ringingMemberId === m.id;
                                            return (
                                                <ListItem
                                                    key={m.id}
                                                    secondaryAction={
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            color={isRinging ? "success" : "warning"}
                                                            disabled={isRinging}
                                                            startIcon={
                                                                isRinging ? (
                                                                    <CircularProgress size={12} sx={{ color: "white" }} />
                                                                ) : (
                                                                    <NotificationsActiveIcon sx={{ fontSize: 14 }} />
                                                                )
                                                            }
                                                            onClick={() => ringAbsentMemberToCurrentMeeting(m)}
                                                            sx={{
                                                                fontWeight: 800,
                                                                fontSize: "0.72rem",
                                                                borderRadius: 2,
                                                                textTransform: "none",
                                                                py: 0.3,
                                                            }}
                                                        >
                                                            {isRinging ? t("call_ringing_badge", "Ringing…") : t("call_ring_btn", "Ring")}
                                                        </Button>
                                                    }
                                                    sx={{
                                                        py: 0.8,
                                                        px: 1.2,
                                                        borderRadius: 2.5,
                                                        mb: 0.8,
                                                        bgcolor: "rgba(255,255,255,0.03)",
                                                        border: "1px solid rgba(255,255,255,0.06)",
                                                    }}
                                                >
                                                    <ListItemText
                                                        primary={<Typography variant="body2" sx={{ fontWeight: 700, color: "white" }} noWrap>{m.full_name}</Typography>}
                                                        secondary={<Typography variant="caption" sx={{ color: "rgba(255,255,255,0.6)" }}>{m.role}</Typography>}
                                                    />
                                                </ListItem>
                                            );
                                        })
                                    )}
                                </List>
                            </>
                        )}
                    </Box>
                </Drawer>
            </Box>
        );
    }

    return (
        <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 2, background: "linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)" }}>
            <Paper elevation={8} sx={{ p: { xs: 3, sm: 5 }, width: "100%", maxWidth: 460, borderRadius: 4, textAlign: "center", background: "rgba(255,255,255,0.05)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.12)" }}>
                <VideoCallIcon sx={{ fontSize: 68, color: "primary.light", mb: 1 }} />
                <Typography variant="h5" sx={{ fontWeight: 900, color: "white", mb: 0.5 }}>
                    {t("call_lobby_title", "Club Live Conference")}
                </Typography>
                <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.6)", mb: 3.5 }}>
                    {t("call_lobby_subtitle", "Join or start official video & audio meetings")}
                </Typography>

                {permError && (
                    <Alert
                        severity="warning"
                        action={
                            <Button
                                color="inherit"
                                size="small"
                                startIcon={<SecurityIcon />}
                                onClick={() => setOpenPermissionsModal(true)}
                                sx={{ fontWeight: 800, textTransform: "none" }}
                            >
                                {t("perm_fix_btn", "Fix")}
                            </Button>
                        }
                        sx={{ mb: 2, textAlign: "left", borderRadius: 2 }}
                    >
                        {permError}
                    </Alert>
                )}

                <Stack spacing={2}>
                    {activeCallInfo.active && (
                        <Button
                            variant="contained"
                            color="success"
                            size="large"
                            startIcon={<MeetingRoomIcon />}
                            onClick={joinExistingGroupCall}
                            sx={{
                                py: 1.8,
                                fontWeight: 900,
                                borderRadius: 3,
                                bgcolor: "#2e7d32",
                                boxShadow: "0 4px 20px rgba(46, 125, 50, 0.5)",
                                "&:hover": { bgcolor: "#1b5e20" },
                            }}
                        >
                            {activeCallInfo.meeting_title
                                ? `${t("join_live_room", "Join")} "${activeCallInfo.meeting_title}" (${activeCallInfo.participant_count} ${t("call_online_badge", "Online")})`
                                : activeCallInfo.call_type === "audio"
                                    ? `${t("call_join_active_audio", "Join Active Club Audio Meeting")} (${activeCallInfo.participant_count} ${t("call_online_badge", "Online")})`
                                    : `${t("call_join_active_video", "Join Active Club Video Meeting")} (${activeCallInfo.participant_count} ${t("call_online_badge", "Online")})`}
                        </Button>
                    )}

                    {isOfficer ? (
                        <Stack spacing={1.5}>
                            <Button
                                variant="contained"
                                size="large"
                                startIcon={<VideoCallIcon />}
                                onClick={() => startGroupConference("video")}
                                disabled={starting}
                                sx={{
                                    py: 1.5,
                                    fontWeight: 900,
                                    borderRadius: 3,
                                    background: "linear-gradient(135deg, #002F6C 0%, #0288d1 100%)",
                                    border: "1px solid rgba(242, 169, 0, 0.4)",
                                }}
                            >
                                {starting ? t("call_starting", "Starting…") : t("call_start_club_video", "Start Club-Wide Video Conference")}
                            </Button>

                            <Button
                                variant="contained"
                                size="large"
                                startIcon={<PhoneInTalkIcon />}
                                onClick={() => startGroupConference("audio")}
                                disabled={starting}
                                sx={{
                                    py: 1.5,
                                    fontWeight: 900,
                                    borderRadius: 3,
                                    bgcolor: "#2E7D32",
                                    "&:hover": { bgcolor: "#1B5E20" },
                                }}
                            >
                                {starting ? t("call_starting", "Starting…") : t("call_start_club_audio", "Start Club-Wide Audio Meeting")}
                            </Button>
                        </Stack>
                    ) : (
                        !activeCallInfo.active && (
                            <Alert
                                severity="info"
                                sx={{
                                    textAlign: "left",
                                    borderRadius: 2,
                                    bgcolor: "rgba(33,150,243,0.15)",
                                    color: "white",
                                    border: "1px solid rgba(33,150,243,0.3)",
                                }}
                            >
                                {t(
                                    "call_no_active_club_meeting",
                                    "No live club meeting is currently active. Club-wide meetings are hosted by Officers."
                                )}
                            </Alert>
                        )
                    )}

                    <Button
                        variant="contained"
                        size="large"
                        startIcon={<GroupsIcon />}
                        onClick={() => {
                            setSelectedGroupMemberIds([]);
                            setGroupCallTitle("");
                            setGroupPickerOpen(true);
                        }}
                        disabled={starting}
                        sx={{
                            py: 1.5,
                            fontWeight: 900,
                            borderRadius: 3,
                            bgcolor: "#F2A900",
                            color: "#002F6C",
                            "&:hover": { bgcolor: "#d99800" },
                        }}
                    >
                        {t("call_selected_members_btn", "Call Selected Members (Group)")}
                    </Button>

                    <Button
                        variant="outlined"
                        size="large"
                        startIcon={<GroupAddIcon />}
                        onClick={() => setMembersOpen(true)}
                        disabled={starting}
                        sx={{
                            py: 1.4,
                            fontWeight: 800,
                            borderRadius: 3,
                            color: "white",
                            borderColor: "rgba(255,255,255,0.35)",
                        }}
                    >
                        {t("call_one_on_one_btn", "Call a Member (1-on-1)")}
                    </Button>

                    <Button
                        startIcon={<SecurityIcon />}
                        onClick={() => setOpenPermissionsModal(true)}
                        sx={{ color: "#F2A900", fontWeight: 700, textTransform: "none" }}
                    >
                        {t("perm_modal_title", "Permissions & Alerts Setup")}
                    </Button>

                    <Button
                        startIcon={<ArrowBackIcon />}
                        onClick={onBack}
                        sx={{ color: "rgba(255,255,255,0.6)", fontWeight: 700 }}
                    >
                        {t("back_to_dashboard", "Back to Dashboard")}
                    </Button>
                </Stack>
            </Paper>

            <AppPermissionsModal
                open={openPermissionsModal}
                onClose={() => setOpenPermissionsModal(false)}
                onPermissionsUpdated={() => setPermError("")}
            />

            <Dialog open={membersOpen} onClose={() => setMembersOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>{t("call_member_modal_title", "Call a Member")}</DialogTitle>
                <DialogContent>
                    {members.filter((m) => m.id !== user?.user_id).length === 0 ? (
                        <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                            {t("call_no_other_members", "No other members available")}
                        </Typography>
                    ) : (
                        <List disablePadding>
                            {members
                                .filter((m) => m.id !== user?.user_id)
                                .map((m) => (
                                    <ListItem
                                        key={m.id}
                                        secondaryAction={
                                            <Stack direction="row" spacing={1}>
                                                <Tooltip title={t("call_audio_tooltip", "Audio Call")}>
                                                    <IconButton color="success" onClick={() => startDirectCall(m, "audio")}>
                                                        <PhoneIcon />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title={t("call_video_tooltip", "Video Call")}>
                                                    <IconButton color="primary" onClick={() => startDirectCall(m, "video")}>
                                                        <VideoCallIcon />
                                                    </IconButton>
                                                </Tooltip>
                                            </Stack>
                                        }
                                        sx={{ py: 1.2, px: 1, borderRadius: 2, mb: 1, bgcolor: "background.paper" }}
                                    >
                                        <ListItemIcon><Avatar sx={{ bgcolor: "primary.main" }}>{m.full_name.charAt(0)}</Avatar></ListItemIcon>
                                        <ListItemText primary={<Typography sx={{ fontWeight: 700 }}>{m.full_name}</Typography>} secondary={m.role} />
                                    </ListItem>
                                ))}
                        </List>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog
                open={groupPickerOpen}
                onClose={() => setGroupPickerOpen(false)}
                maxWidth="sm"
                fullWidth
                sx={{ "& .MuiDialog-paper": { m: { xs: 1.5, sm: 2 }, borderRadius: 3.5 } }}
            >
                <DialogTitle sx={{ fontWeight: 800 }}>
                    {t("call_selected_modal_title", "Call Selected Members")}
                </DialogTitle>
                <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
                    <Stack spacing={2} sx={{ mt: 0.5 }}>
                        <TextField
                            fullWidth
                            size="small"
                            label={t("call_meeting_title_label", "Call / Meeting Title (Optional)")}
                            value={groupCallTitle}
                            onChange={(e) => setGroupCallTitle(e.target.value)}
                            placeholder={t("call_meeting_title_placeholder", "e.g. Charity Committee Sync")}
                        />

                        <MemberPickerBox
                            selectedIds={selectedGroupMemberIds}
                            onChange={setSelectedGroupMemberIds}
                            membersOverride={members}
                            title={t("call_choose_members_title", "Choose Members to Invite")}
                            helperText={t(
                                "call_selected_members_only_hint",
                                "Only the selected members will receive the call notification."
                            )}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2.5, gap: 1, flexWrap: "wrap" }}>
                    <Button onClick={() => setGroupPickerOpen(false)} sx={{ minHeight: 44 }}>
                        {t("cancel_btn", "Cancel")}
                    </Button>
                    <Button
                        variant="outlined"
                        color="success"
                        startIcon={<PhoneInTalkIcon />}
                        disabled={selectedGroupMemberIds.length === 0 || starting}
                        onClick={() => startSelectedGroupConference("audio")}
                        sx={{ fontWeight: 800, minHeight: 44 }}
                    >
                        {t("call_audio_tooltip", "Audio Call")} ({selectedGroupMemberIds.length})
                    </Button>
                    <Button
                        variant="contained"
                        color="primary"
                        startIcon={<VideoCallIcon />}
                        disabled={selectedGroupMemberIds.length === 0 || starting}
                        onClick={() => startSelectedGroupConference("video")}
                        sx={{ fontWeight: 800, minHeight: 44 }}
                    >
                        {t("call_video_tooltip", "Video Call")} ({selectedGroupMemberIds.length})
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

const ControlBtn: React.FC<{
    active: boolean;
    activeColor?: string;
    dimmed?: boolean;
    label: string;
    onClick: () => void;
    children: React.ReactNode;
}> = ({ active, activeColor = "error.main", dimmed = false, label, onClick, children }) => (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5 }}>
        <IconButton
            onClick={onClick}
            sx={{
                width: { xs: 46, sm: 54 },
                height: { xs: 46, sm: 54 },
                bgcolor: active ? activeColor : "rgba(255,255,255,0.15)",
                backdropFilter: "blur(8px)",
                color: "white",
                opacity: dimmed ? 0.48 : 1,
                "&:hover": {
                    bgcolor: active ? activeColor : "rgba(255,255,255,0.28)",
                    transform: dimmed ? "none" : "scale(1.06)",
                },
                transition: "all 0.18s ease",
            }}
        >
            {children}
        </IconButton>
        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)", fontSize: "0.65rem", fontWeight: 600 }}>
            {label}
        </Typography>
    </Box>
);