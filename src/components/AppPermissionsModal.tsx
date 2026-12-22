// chatup/frontend/src/components/AppPermissionsModal.tsx
import React, { useState, useEffect, useCallback } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Typography,
    Button,
    Stack,
    Chip,
    Paper,
    IconButton,
    Alert,
    CircularProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import MicIcon from "@mui/icons-material/Mic";
import VideocamIcon from "@mui/icons-material/Videocam";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import SecurityIcon from "@mui/icons-material/Security";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { useTranslation } from "react-i18next";
import { subscribeToPushNotifications, isPushSubscribed } from "../utils/pushManager";
import { playNotificationChime } from "../utils/sound";

type PermState = "granted" | "denied" | "prompt" | "unsupported";

interface AppPermissionsModalProps {
    open: boolean;
    onClose: () => void;
    onPermissionsUpdated?: () => void;
}

const checkStorageAvailable = (): boolean => {
    try {
        const testKey = "__heimodesk_storage_test__";
        localStorage.setItem(testKey, "1");
        localStorage.removeItem(testKey);
        return Boolean(navigator.cookieEnabled);
    } catch {
        return false;
    }
};

export const AppPermissionsModal: React.FC<AppPermissionsModalProps> = ({
    open,
    onClose,
    onPermissionsUpdated,
}) => {
    const { t } = useTranslation();

    const [notifState, setNotifState] = useState < PermState > ("prompt");
    const [pushSubscribed, setPushSubscribed] = useState(false);
    const [micState, setMicState] = useState < PermState > ("prompt");
    const [camState, setCamState] = useState < PermState > ("prompt");
    const [cookiesOk, setCookiesOk] = useState < boolean > (true);

    const [busyNotif, setBusyNotif] = useState(false);
    const [busyMedia, setBusyMedia] = useState(false);
    const [feedback, setFeedback] = useState < { type: "success" | "warning" | "error"; text: string } | null > (null);

    const refreshStatuses = useCallback(async () => {
        setCookiesOk(checkStorageAvailable());

        if (!("Notification" in window)) {
            setNotifState("unsupported");
            setPushSubscribed(false);
        } else {
            const p = Notification.permission;
            setNotifState(p === "granted" ? "granted" : p === "denied" ? "denied" : "prompt");
            if (p === "granted") {
                const sub = await isPushSubscribed().catch(() => false);
                setPushSubscribed(sub);
            } else {
                setPushSubscribed(false);
            }
        }

        if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
            try {
                const micRes = await navigator.permissions.query({ name: "microphone" as PermissionName });
                setMicState(micRes.state as PermState);
            } catch {
                setMicState("mediaDevices" in navigator ? "prompt" : "unsupported");
            }
            try {
                const camRes = await navigator.permissions.query({ name: "camera" as PermissionName });
                setCamState(camRes.state as PermState);
            } catch {
                setCamState("mediaDevices" in navigator ? "prompt" : "unsupported");
            }
        } else {
            const hasMedia = "mediaDevices" in navigator && typeof navigator.mediaDevices.getUserMedia === "function";
            setMicState(hasMedia ? "prompt" : "unsupported");
            setCamState(hasMedia ? "prompt" : "unsupported");
        }
    }, []);

    useEffect(() => {
        if (open) {
            setFeedback(null);
            void refreshStatuses();
        }
    }, [open, refreshStatuses]);

    const handleEnableNotifications = async () => {
        setBusyNotif(true);
        setFeedback(null);
        try {
            const ok = await subscribeToPushNotifications();
            if (ok) {
                localStorage.setItem("chatup_push_dismissed", "true");
                setFeedback({
                    type: "success",
                    text: t("perm_notif_enabled_msg", "Notifications and ringing alerts are now enabled!"),
                });
            } else if ("Notification" in window && Notification.permission === "denied") {
                setFeedback({
                    type: "error",
                    text: t(
                        "perm_notif_blocked_help",
                        "Notifications are blocked in your browser. Tap the lock/AA icon in the address bar -> Site Settings -> Notifications -> Allow, then reload."
                    ),
                });
            } else {
                setFeedback({
                    type: "warning",
                    text: t(
                        "perm_notif_ios_hint",
                        "Notifications could not be enabled. On iPhone/iPad, make sure you open the app from the Home Screen icon."
                    ),
                });
            }
        } finally {
            setBusyNotif(false);
            await refreshStatuses();
            onPermissionsUpdated?.();
        }
    };

    const handleTestMicAndCam = async () => {
        if (!navigator.mediaDevices?.getUserMedia) {
            setFeedback({
                type: "error",
                text: t("perm_media_unsupported", "Camera/Microphone access is not available in this browser."),
            });
            return;
        }
        setBusyMedia(true);
        setFeedback(null);
        try {
            let stream: MediaStream;
            let camGranted = true;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
            } catch {
                camGranted = false;
                stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            }
            // Stop all test tracks immediately so camera indicator turns off
            stream.getTracks().forEach((tr) => tr.stop());
            setMicState("granted");
            if (camGranted) {
                setCamState("granted");
                setFeedback({
                    type: "success",
                    text: t("perm_media_both_ok", "Microphone and Camera permissions are active and ready for calls!"),
                });
            } else {
                setFeedback({
                    type: "warning",
                    text: t("perm_media_audio_only_ok", "Microphone is ready! Camera was unavailable or blocked."),
                });
            }
        } catch {
            setMicState("denied");
            setFeedback({
                type: "error",
                text: t(
                    "perm_media_blocked_help",
                    "Microphone/Camera access was blocked. Tap the lock/AA icon in your browser address bar -> Allow Microphone & Camera, then try again."
                ),
            });
        } finally {
            setBusyMedia(false);
            onPermissionsUpdated?.();
        }
    };

    const handleTestSound = async () => {
        await playNotificationChime();
        setFeedback({
            type: "success",
            text: t("perm_sound_tested_msg", "Call audio and notification chimes are unlocked!"),
        });
    };

    const renderStatusChip = (ok: boolean, blocked: boolean, okLabel: string, pendingLabel: string, blockedLabel: string) => {
        if (ok) {
            return (
                <Chip
                    icon={<CheckCircleIcon sx={{ fontSize: 16 }} />}
                    label={okLabel}
                    color="success"
                    size="small"
                    sx={{ fontWeight: 800 }}
                />
            );
        }
        if (blocked) {
            return (
                <Chip
                    icon={<WarningAmberIcon sx={{ fontSize: 16 }} />}
                    label={blockedLabel}
                    color="error"
                    size="small"
                    sx={{ fontWeight: 800 }}
                />
            );
        }
        return (
            <Chip
                icon={<WarningAmberIcon sx={{ fontSize: 16 }} />}
                label={pendingLabel}
                color="warning"
                size="small"
                sx={{ fontWeight: 800 }}
            />
        );
    };

    const isNotifReady = notifState === "granted" && pushSubscribed;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            sx={{ "& .MuiDialog-paper": { m: { xs: 1.5, sm: 2 }, borderRadius: 4 } }}
        >
            <DialogTitle sx={{ fontWeight: 900, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <SecurityIcon color="primary" />
                    <span>{t("perm_modal_title", "Permissions & Alerts Setup")}</span>
                </Box>
                <IconButton size="small" onClick={onClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>

            <DialogContent dividers>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {t(
                        "perm_modal_subtitle",
                        "If you skipped alerts or call permissions on startup, enable them here so incoming rings, audio, and video work smoothly."
                    )}
                </Typography>

                {feedback && (
                    <Alert severity={feedback.type} sx={{ mb: 2, borderRadius: 2.5, fontWeight: 600 }}>
                        {feedback.text}
                    </Alert>
                )}

                <Stack spacing={2}>
                    {/* 1. Push Notifications */}
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, gap: 1, flexWrap: "wrap" }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <NotificationsActiveIcon sx={{ color: "#F2A900" }} />
                                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                    {t("perm_notif_title", "Push Notifications & Ring Alerts")}
                                </Typography>
                            </Box>
                            {renderStatusChip(
                                isNotifReady,
                                notifState === "denied",
                                t("perm_status_enabled", "Enabled"),
                                t("perm_status_not_enabled", "Not Enabled"),
                                t("perm_status_blocked", "Blocked")
                            )}
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                            {t("perm_notif_desc", "Required for incoming call rings and urgent club chat alerts.")}
                        </Typography>
                        {notifState === "denied" ? (
                            <Alert severity="warning" sx={{ borderRadius: 2 }}>
                                {t(
                                    "perm_notif_blocked_help",
                                    "Notifications are blocked in your browser. Tap the lock/AA icon in the address bar -> Site Settings -> Notifications -> Allow, then reload."
                                )}
                            </Alert>
                        ) : (
                            <Button
                                variant={isNotifReady ? "outlined" : "contained"}
                                onClick={handleEnableNotifications}
                                disabled={busyNotif || notifState === "unsupported"}
                                startIcon={busyNotif ? <CircularProgress size={16} /> : <NotificationsActiveIcon />}
                                sx={{
                                    fontWeight: 800,
                                    borderRadius: 2.5,
                                    minHeight: 44,
                                    textTransform: "none",
                                    bgcolor: isNotifReady ? undefined : "#002F6C",
                                }}
                            >
                                {isNotifReady
                                    ? t("perm_resync_notif_btn", "Re-sync Push Subscription")
                                    : t("push.enable", "Enable Notifications")}
                            </Button>
                        )}
                    </Paper>

                    {/* 2. Microphone & Camera */}
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, gap: 1, flexWrap: "wrap" }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <MicIcon color="primary" />
                                <VideocamIcon color="primary" />
                                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                    {t("perm_media_title", "Microphone & Camera")}
                                </Typography>
                            </Box>
                            <Stack direction="row" spacing={0.8}>
                                {renderStatusChip(
                                    micState === "granted",
                                    micState === "denied",
                                    t("perm_mic_ok", "Mic OK"),
                                    t("perm_mic_ask", "Mic: Ask"),
                                    t("perm_mic_blocked", "Mic Blocked")
                                )}
                                {renderStatusChip(
                                    camState === "granted",
                                    camState === "denied",
                                    t("perm_cam_ok", "Cam OK"),
                                    t("perm_cam_ask", "Cam: Ask"),
                                    t("perm_cam_blocked", "Cam Blocked")
                                )}
                            </Stack>
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                            {t("perm_media_desc", "Allow browser access before joining audio or video meetings.")}
                        </Typography>
                        <Button
                            variant={micState === "granted" && camState === "granted" ? "outlined" : "contained"}
                            color="primary"
                            onClick={handleTestMicAndCam}
                            disabled={busyMedia}
                            startIcon={busyMedia ? <CircularProgress size={16} /> : <VideocamIcon />}
                            sx={{ fontWeight: 800, borderRadius: 2.5, minHeight: 44, textTransform: "none" }}
                        >
                            {t("perm_allow_test_media_btn", "Allow & Test Mic / Camera")}
                        </Button>
                    </Paper>

                    {/* 3. Call Sound & Audio Playback */}
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, gap: 1, flexWrap: "wrap" }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <VolumeUpIcon color="success" />
                                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                    {t("perm_sound_title", "Call Ringtone & Audio")}
                                </Typography>
                            </Box>
                            <Chip
                                label={t("perm_tap_to_test", "Tap to Unlock")}
                                size="small"
                                variant="outlined"
                                sx={{ fontWeight: 700 }}
                            />
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                            {t("perm_sound_desc", "Unlocks browser sound so incoming call rings and message chimes play reliably.")}
                        </Typography>
                        <Button
                            variant="outlined"
                            color="success"
                            onClick={handleTestSound}
                            startIcon={<VolumeUpIcon />}
                            sx={{ fontWeight: 800, borderRadius: 2.5, minHeight: 44, textTransform: "none" }}
                        >
                            {t("perm_test_sound_btn", "Unlock & Play Test Chime")}
                        </Button>
                    </Paper>

                    {/* 4. Cookies & Local Storage */}
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.8, gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                🍪 {t("perm_cookies_title", "Cookies & App Storage")}
                            </Typography>
                            {renderStatusChip(
                                cookiesOk,
                                !cookiesOk,
                                t("perm_status_enabled", "Enabled"),
                                t("perm_status_not_enabled", "Disabled"),
                                t("perm_status_blocked", "Blocked")
                            )}
                        </Stack>
                        <Typography variant="body2" color="text.secondary">
                            {cookiesOk
                                ? t("perm_cookies_ok_desc", "Browser cookies and storage are active to keep you signed in and save your language.")
                                : t("perm_cookies_blocked_desc", "Cookies or storage appear blocked. Enable cookies in browser settings so login and preferences stay saved.")}
                        </Typography>
                    </Paper>
                </Stack>
            </DialogContent>

            <DialogActions sx={{ p: 2 }}>
                <Button onClick={onClose} variant="contained" fullWidth sx={{ fontWeight: 800, minHeight: 46, borderRadius: 2.5 }}>
                    {t("done_btn", "Done")}
                </Button>
            </DialogActions>
        </Dialog>
    );
};