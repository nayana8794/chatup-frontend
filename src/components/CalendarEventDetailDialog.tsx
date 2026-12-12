// chatup/frontend/src/components/CalendarEventDetailDialog.tsx
import React, { useState } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Stack,
    Typography,
    Button,
    Chip,
    IconButton,
    Divider,
    Tooltip,
    Alert,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import DirectionsIcon from "@mui/icons-material/Directions";
import VideoCameraFrontIcon from "@mui/icons-material/VideoCameraFront";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import RepeatIcon from "@mui/icons-material/Repeat";
import LockIcon from "@mui/icons-material/Lock";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HelpIcon from "@mui/icons-material/Help";
import CancelIcon from "@mui/icons-material/Cancel";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import Diversity1Icon from "@mui/icons-material/Diversity1";
import PersonIcon from "@mui/icons-material/Person";
import DescriptionIcon from "@mui/icons-material/Description";
import HowToVoteIcon from "@mui/icons-material/HowToVote";
import { useTranslation } from "react-i18next";
import apiClient from "../api/client";
import {
    type CalendarUnifiedItem,
    buildGoogleCalendarUrl,
    getContrastTextColor,
    parseUtcDate,
} from "../utils/calendarUtils";

interface CalendarEventDetailDialogProps {
    open: boolean;
    item: CalendarUnifiedItem | null;
    onClose: () => void;
    onEditPlannedMeeting: (item: CalendarUnifiedItem) => void;
    onEditClubEvent: (eventId: string) => void;
    onOpenEventRsvpModal: (item: CalendarUnifiedItem) => void;
    onOpenAttendees: (eventId: string, title: string) => void;
    onRefresh: () => void;
    onJoinBuiltinVideo?: (roomId: string) => void;
}

export const CalendarEventDetailDialog: React.FC<CalendarEventDetailDialogProps> = ({
    open,
    item,
    onClose,
    onEditPlannedMeeting,
    onEditClubEvent,
    onOpenEventRsvpModal,
    onOpenAttendees,
    onRefresh,
    onJoinBuiltinVideo,
}) => {
    const { t } = useTranslation();
    const [busy, setBusy] = useState(false);
    const [errMsg, setErrMsg] = useState<string | null>(null);

    if (!item) return null;

    const startDate = parseUtcDate(item.start_time);
    const endDate = item.end_time ? parseUtcDate(item.end_time) : null;
    const isPassed = startDate < new Date();
    const headerContrast = getContrastTextColor(item.color_hex);

    const formattedDate = startDate.toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    });

    const formattedTime = item.all_day
        ? t("calendar_all_day", "All-day event")
        : `${startDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${endDate ? ` – ${endDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""
        }`;

    const googleMapsUrl = item.location
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(item.location)}`
        : null;

    const handleRSVP = async (status: "GOING" | "MAYBE" | "DECLINED") => {
        setErrMsg(null);
        if (item.source_type === "EVENT") {
            if (
                status === "GOING" &&
                (item.allows_guests || (item.duty_shifts && item.duty_shifts.length > 0))
            ) {
                onClose();
                onOpenEventRsvpModal(item);
                return;
            }
            setBusy(true);
            try {
                await apiClient.post(`/events/${item.source_id}/rsvp`, {
                    status,
                    guest_count: 0,
                    duty_shift_id: null,
                });
                onRefresh();
                onClose();
            } catch (err: any) {
                setErrMsg(err.response?.data?.detail || "Error submitting RSVP");
            } finally {
                setBusy(false);
            }
            return;
        }

        if (item.source_type === "PLANNED_MEETING") {
            setBusy(true);
            try {
                await apiClient.post(`/calendar/entries/${item.source_id}/rsvp`, { status });
                onRefresh();
                onClose();
            } catch (err: any) {
                setErrMsg(err.response?.data?.detail || "Error updating response");
            } finally {
                setBusy(false);
            }
        }
    };

    const handleDelete = async () => {
        if (!window.confirm(t("calendar_confirm_delete", "Are you sure you want to delete this item?"))) return;
        setBusy(true);
        setErrMsg(null);
        try {
            if (item.source_type === "EVENT") {
                await apiClient.delete(`/events/${item.source_id}`);
            } else if (item.source_type === "PLANNED_MEETING") {
                await apiClient.delete(`/calendar/entries/${item.source_id}`);
            }
            onRefresh();
            onClose();
        } catch (err: any) {
            setErrMsg(err.response?.data?.detail || "Failed to delete");
        } finally {
            setBusy(false);
        }
    };

    const handleEditClick = () => {
        onClose();
        if (item.source_type === "EVENT") {
            onEditClubEvent(item.source_id);
        } else if (item.source_type === "PLANNED_MEETING") {
            onEditPlannedMeeting(item);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            sx={{ "& .MuiDialog-paper": { m: { xs: 1.5, sm: 2 }, borderRadius: 3.5, overflow: "hidden" } }}
        >
            {/* Google Calendar Colored Banner Header */}
            <DialogTitle
                sx={{
                    bgcolor: item.color_hex || "#002F6C",
                    color: headerContrast,
                    py: 2,
                    px: 2.5,
                }}
            >
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
                    <Box sx={{ flex: 1 }}>
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 0.8, mb: 1 }}>
                            <Chip
                                label={item.category.replace(/_/g, " ")}
                                size="small"
                                sx={{
                                    bgcolor: "rgba(255,255,255,0.22)",
                                    color: headerContrast,
                                    fontWeight: 800,
                                    fontSize: "0.72rem",
                                }}
                            />
                            {item.is_recurring_instance && (
                                <Chip
                                    icon={<RepeatIcon sx={{ color: `${headerContrast} !important`, fontSize: 16 }} />}
                                    label={item.recurrence_rule}
                                    size="small"
                                    sx={{
                                        bgcolor: "rgba(255,255,255,0.22)",
                                        color: headerContrast,
                                        fontWeight: 800,
                                        fontSize: "0.72rem",
                                    }}
                                />
                            )}
                            {item.visibility !== "CLUB_ALL" && (
                                <Chip
                                    icon={<LockIcon sx={{ color: `${headerContrast} !important`, fontSize: 15 }} />}
                                    label={item.visibility.replace("_", " ")}
                                    size="small"
                                    sx={{
                                        bgcolor: "rgba(0,0,0,0.25)",
                                        color: "#FFFFFF",
                                        fontWeight: 800,
                                        fontSize: "0.72rem",
                                    }}
                                />
                            )}
                        </Stack>
                        <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1.25 }}>
                            {item.title}
                        </Typography>
                    </Box>

                    <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        {item.can_edit && (
                            <>
                                <Tooltip title={t("calendar_edit_btn", "Edit")}>
                                    <IconButton onClick={handleEditClick} size="small" sx={{ color: headerContrast }}>
                                        <EditIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title={t("delete_btn", "Delete")}>
                                    <IconButton onClick={handleDelete} disabled={busy} size="small" sx={{ color: headerContrast }}>
                                        <DeleteIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </>
                        )}
                        <IconButton onClick={onClose} size="small" sx={{ color: headerContrast }}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </Stack>
                </Stack>
            </DialogTitle>

            <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
                {errMsg && (
                    <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                        {errMsg}
                    </Alert>
                )}

                <Stack spacing={2}>
                    {/* Date & Time */}
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
                        <AccessTimeIcon color="primary" sx={{ mt: 0.3 }} />
                        <Box>
                            <Typography variant="body1" sx={{ fontWeight: 800 }}>
                                {formattedDate}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                                {formattedTime}
                            </Typography>
                        </Box>
                    </Box>

                    {/* Location & Driving Directions */}
                    {item.location && (
                        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
                            <LocationOnIcon color="error" sx={{ mt: 0.3 }} />
                            <Box sx={{ flex: 1 }}>
                                <Typography variant="body1" sx={{ fontWeight: 700 }}>
                                    {item.location}
                                </Typography>
                                {!item.is_online && googleMapsUrl && (
                                    <Button
                                        size="small"
                                        startIcon={<DirectionsIcon />}
                                        href={googleMapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        sx={{ fontWeight: 800, px: 0, textTransform: "none" }}
                                    >
                                        {t("drive_directions", "Open Map / Directions")}
                                    </Button>
                                )}
                            </Box>
                        </Box>
                    )}

                    {/* Built-In WebRTC Video Room or External Online Link */}
                    {(item.use_builtin_video || (item.is_online && item.meeting_link)) && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                            {item.use_builtin_video ? (
                                <Button
                                    variant="contained"
                                    color="success"
                                    startIcon={<VideoCallIcon />}
                                    onClick={() => {
                                        if (onJoinBuiltinVideo && item.video_room_id) {
                                            onClose();
                                            onJoinBuiltinVideo(item.video_room_id);
                                        }
                                    }}
                                    sx={{ fontWeight: 800, borderRadius: 2.5, minHeight: 44 }}
                                >
                                    {t("join_live_room", "Join Club Video Room")}
                                </Button>
                            ) : (
                                item.meeting_link && (
                                    <Button
                                        variant="outlined"
                                        startIcon={<VideoCameraFrontIcon />}
                                        href={item.meeting_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        sx={{ fontWeight: 800, borderRadius: 2.5, minHeight: 44 }}
                                    >
                                        {t("join_external_meeting", "Join Online Meeting")}
                                    </Button>
                                )
                            )}
                        </Box>
                    )}

                    {/* Organizer */}
                    {item.organizer_name && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                            <PersonIcon color="action" />
                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                                {t("cal_organizer_label", "Organizer")}: <b>{item.organizer_name}</b>
                            </Typography>
                        </Box>
                    )}

                    {/* Description */}
                    {item.description && (
                        <Box sx={{ p: 1.8, bgcolor: "background.default", borderRadius: 2.5 }}>
                            <Typography variant="body2" sx={{ whiteSpace: "pre-line", lineHeight: 1.6 }}>
                                {item.description}
                            </Typography>
                        </Box>
                    )}

                    {/* Proposal Info */}
                    {item.source_type === "PROPOSAL" && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Chip
                                icon={<HowToVoteIcon />}
                                label={`${item.endorsed_count} ${t("member_endorsements_count", "Member Endorsements")}`}
                                color="secondary"
                                sx={{ fontWeight: 800 }}
                            />
                            {typeof item.estimated_budget === "number" && item.estimated_budget > 0 && (
                                <Chip
                                    label={`${t("est_budget_label", "Est. Budget")}: €${item.estimated_budget.toFixed(2)}`}
                                    variant="outlined"
                                    sx={{ fontWeight: 800 }}
                                />
                            )}
                        </Box>
                    )}

                    {/* Meeting Minute Info */}
                    {item.source_type === "MEETING_MINUTE" && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <DescriptionIcon color="primary" />
                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                                {t("cal_mom_record_note", "Recorded in Official Meeting Minutes Archive")}
                            </Typography>
                        </Box>
                    )}

                    {/* Duty Shifts & Family Invited Badges for Events */}
                    {item.source_type === "EVENT" && (
                        <>
                            {item.allows_guests && (
                                <Box>
                                    <Chip
                                        icon={<Diversity1Icon sx={{ color: "white !important" }} />}
                                        label={t("family_invited_badge", "Family Invited")}
                                        size="small"
                                        sx={{ bgcolor: "#7B1FA2", color: "white", fontWeight: 800 }}
                                    />
                                </Box>
                            )}

                            {item.duty_shifts && item.duty_shifts.length > 0 && (
                                <Box sx={{ p: 1.5, bgcolor: "background.default", borderRadius: 2.5 }}>
                                    <Typography variant="caption" sx={{ fontWeight: 800, color: "text.secondary", display: "block", mb: 1 }}>
                                        {t("duty_shifts_title", "Volunteer Duty Shifts")}:
                                    </Typography>
                                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.8 }}>
                                        {item.duty_shifts.map((s) => (
                                            <Chip
                                                key={s.id}
                                                size="small"
                                                icon={<AssignmentIndIcon />}
                                                label={`${s.title} (${s.start_time}-${s.end_time}) • ${s.assigned_count || 0}${s.max_volunteers ? `/${s.max_volunteers}` : ""
                                                    }`}
                                                color={item.my_duty_shift_id === s.id ? "primary" : "default"}
                                                variant={item.my_duty_shift_id === s.id ? "filled" : "outlined"}
                                                sx={{ fontWeight: 700 }}
                                            />
                                        ))}
                                    </Box>
                                </Box>
                            )}
                        </>
                    )}

                    {/* Attendance Summary & RSVP Controls */}
                    {(item.source_type === "EVENT" || item.source_type === "PLANNED_MEETING") && (
                        <>
                            <Divider />
                            <Box
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    flexWrap: "wrap",
                                    gap: 1,
                                }}
                            >
                                <Box
                                    sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        flexWrap: "wrap",
                                        gap: 0.8,
                                        cursor: item.source_type === "EVENT" ? "pointer" : "default",
                                    }}
                                    onClick={() => {
                                        if (item.source_type === "EVENT") {
                                            onOpenAttendees(item.source_id, item.title);
                                        }
                                    }}
                                >
                                    <PeopleAltIcon color="action" fontSize="small" />
                                    <Chip label={`${item.going_count} ${t("rsvp_going", "Going")}`} color="success" size="small" sx={{ fontWeight: 800 }} />
                                    {item.total_guests_count > 0 && (
                                        <Chip label={`+${item.total_guests_count}`} color="secondary" size="small" sx={{ fontWeight: 800 }} />
                                    )}
                                    <Chip label={`${item.maybe_count} ${t("rsvp_maybe", "Maybe")}`} color="warning" size="small" sx={{ fontWeight: 800 }} />
                                    <Chip label={`${item.declined_count} ${t("rsvp_declined", "Can't Go")}`} color="error" size="small" sx={{ fontWeight: 800 }} />
                                </Box>

                                {item.source_type === "EVENT" && (
                                    <Button
                                        size="small"
                                        onClick={() => onOpenAttendees(item.source_id, item.title)}
                                        sx={{ fontWeight: 800, textTransform: "none" }}
                                    >
                                        {t("whos_coming_btn", "Attendees")}
                                    </Button>
                                )}
                            </Box>

                            {!(item.source_type === "EVENT" && isPassed) && (
                                <Stack direction="row" spacing={1}>
                                    <Button
                                        variant={item.my_rsvp === "GOING" ? "contained" : "outlined"}
                                        color="success"
                                        disabled={busy}
                                        startIcon={<CheckCircleIcon />}
                                        onClick={() => handleRSVP("GOING")}
                                        sx={{ flex: 1, minHeight: 46, fontWeight: 800 }}
                                    >
                                        {t("rsvp_going", "Going")}
                                    </Button>
                                    <Button
                                        variant={item.my_rsvp === "MAYBE" ? "contained" : "outlined"}
                                        color="warning"
                                        disabled={busy}
                                        startIcon={<HelpIcon />}
                                        onClick={() => handleRSVP("MAYBE")}
                                        sx={{ flex: 1, minHeight: 46, fontWeight: 800 }}
                                    >
                                        {t("rsvp_maybe", "Maybe")}
                                    </Button>
                                    <Button
                                        variant={item.my_rsvp === "DECLINED" ? "contained" : "outlined"}
                                        color="error"
                                        disabled={busy}
                                        startIcon={<CancelIcon />}
                                        onClick={() => handleRSVP("DECLINED")}
                                        sx={{ flex: 1, minHeight: 46, fontWeight: 800 }}
                                    >
                                        {t("rsvp_declined", "Can't Go")}
                                    </Button>
                                </Stack>
                            )}
                        </>
                    )}
                </Stack>
            </DialogContent>

            <DialogActions sx={{ px: { xs: 2, sm: 3 }, pb: 2.5, justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                <Button
                    size="small"
                    variant="text"
                    endIcon={<OpenInNewIcon />}
                    href={buildGoogleCalendarUrl(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ fontWeight: 800, textTransform: "none" }}
                >
                    {t("cal_add_to_google", "Add to Google Calendar")}
                </Button>
                <Button onClick={onClose} variant="contained" sx={{ fontWeight: 800, minHeight: 44 }}>
                    {t("close_btn", "Close")}
                </Button>
            </DialogActions>
        </Dialog>
    );
};