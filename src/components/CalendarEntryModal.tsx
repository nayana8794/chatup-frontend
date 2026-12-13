// chatup/frontend/src/components/CalendarEntryModal.tsx
import React, { useState, useEffect } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Stack,
    TextField,
    Button,
    MenuItem,
    FormControlLabel,
    Checkbox,
    Switch,
    Typography,
    IconButton,
    Tooltip,
    Alert,
    Divider,
    CircularProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CheckIcon from "@mui/icons-material/Check";
import DeleteIcon from "@mui/icons-material/Delete";
import RepeatIcon from "@mui/icons-material/Repeat";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import LockIcon from "@mui/icons-material/Lock";
import GroupsIcon from "@mui/icons-material/Groups";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import apiClient from "../api/client";
import {
    type CalendarEntryCategory,
    type CalendarEntryStatus,
    type CalendarUnifiedItem,
    type CalendarVisibility,
    type RecurrenceRule,
    GOOGLE_CALENDAR_COLORS,
    parseUtcDate,
    toLocalDateInput,
    toLocalDatetimeInput,
} from "../utils/calendarUtils";
import { MemberPickerBox } from "./MemberPickerBox";

interface CalendarEntryModalProps {
    open: boolean;
    onClose: () => void;
    onSaved: () => void;
    editingItem?: CalendarUnifiedItem | null;
    initialStartDate?: Date | null;
    initialAllDay?: boolean;
}

const CALENDAR_MANAGERS = [
    "SUPER_ADMIN",
    "PRESIDENT",
    "VICE_PRESIDENT",
    "SECRETARY",
    "VICE_SECRETARY",
    "PLANNER",
    "VICE_PLANNER",
    "TREASURER",
];

export const CalendarEntryModal: React.FC<CalendarEntryModalProps> = ({
    open,
    onClose,
    onSaved,
    editingItem,
    initialStartDate,
    initialAllDay = false,
}) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const isManager = CALENDAR_MANAGERS.includes(user?.role || "");

    const [title, setTitle] = useState("");
    const [category, setCategory] = useState<CalendarEntryCategory>("PLANNED_MEETING");
    const [allDay, setAllDay] = useState(false);
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [location, setLocation] = useState("");
    const [isOnline, setIsOnline] = useState(false);
    const [useBuiltinVideo, setUseBuiltinVideo] = useState(false);
    const [meetingLink, setMeetingLink] = useState("");
    const [description, setDescription] = useState("");
    const [colorHex, setColorHex] = useState("#1E88E5");
    const [visibility, setVisibility] = useState<CalendarVisibility>("CLUB_ALL");
    const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>("NONE");
    const [recurrenceUntil, setRecurrenceUntil] = useState("");
    const [reminderMinutes, setReminderMinutes] = useState<number>(30);
    const [status, setStatus] = useState<CalendarEntryStatus>("CONFIRMED");
    const [selectedAttendeeIds, setSelectedAttendeeIds] = useState<string[]>([]);
    const [restrictToSelectedMembers, setRestrictToSelectedMembers] = useState(false);

    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setErrorMsg(null);

        if (editingItem && editingItem.source_type === "PLANNED_MEETING") {
            setTitle(editingItem.title);
            setCategory((editingItem.category as CalendarEntryCategory) || "PLANNED_MEETING");
            const isAllDay = Boolean(editingItem.all_day);
            setAllDay(isAllDay);

            const sDate = parseUtcDate(editingItem.start_time);
            const eDate = editingItem.end_time
                ? parseUtcDate(editingItem.end_time)
                : new Date(sDate.getTime() + 3600000);

            if (isAllDay) {
                setStartTime(toLocalDateInput(sDate));
                setEndTime(toLocalDateInput(eDate));
            } else {
                setStartTime(toLocalDatetimeInput(sDate));
                setEndTime(toLocalDatetimeInput(eDate));
            }

            setLocation(editingItem.location || "");
            setIsOnline(Boolean(editingItem.is_online));
            setUseBuiltinVideo(Boolean(editingItem.use_builtin_video));
            setMeetingLink(editingItem.meeting_link || "");
            setDescription(editingItem.description || "");
            setColorHex(editingItem.color_hex || "#1E88E5");
            setVisibility((editingItem.visibility as CalendarVisibility) || "CLUB_ALL");
            setRecurrenceRule((editingItem.recurrence_rule as RecurrenceRule) || "NONE");
            setRecurrenceUntil(
                editingItem.recurrence_until ? toLocalDateInput(editingItem.recurrence_until) : ""
            );
            setReminderMinutes(
                editingItem.reminders_minutes && editingItem.reminders_minutes.length > 0
                    ? editingItem.reminders_minutes[0]
                    : -1
            );
            setStatus((editingItem.status as CalendarEntryStatus) || "CONFIRMED");

            const savedAttendees = editingItem.attendee_user_ids || [];
            setSelectedAttendeeIds(savedAttendees);
            setRestrictToSelectedMembers(savedAttendees.length > 0);
        } else {
            const baseStart = initialStartDate ? new Date(initialStartDate) : new Date();
            if (!initialStartDate) {
                baseStart.setMinutes(0, 0, 0);
                baseStart.setHours(baseStart.getHours() + 1);
            }
            const baseEnd = new Date(baseStart.getTime() + 3600000);

            setTitle("");
            setCategory(isManager ? "PLANNED_MEETING" : "REMINDER");
            setAllDay(initialAllDay);
            if (initialAllDay) {
                setStartTime(toLocalDateInput(baseStart));
                setEndTime(toLocalDateInput(baseStart));
            } else {
                setStartTime(toLocalDatetimeInput(baseStart));
                setEndTime(toLocalDatetimeInput(baseEnd));
            }
            setLocation("");
            setIsOnline(false);
            setUseBuiltinVideo(false);
            setMeetingLink("");
            setDescription("");
            setColorHex(isManager ? "#1E88E5" : "#00897B");
            setVisibility(isManager ? "CLUB_ALL" : "PRIVATE");
            setRecurrenceRule("NONE");
            setRecurrenceUntil("");
            setReminderMinutes(30);
            setStatus("CONFIRMED");
            setSelectedAttendeeIds([]);
            setRestrictToSelectedMembers(false);
        }
    }, [open, editingItem, initialStartDate, initialAllDay, isManager]);

    const handleAllDayToggle = (checked: boolean) => {
        setAllDay(checked);
        if (checked) {
            setStartTime(startTime ? startTime.slice(0, 10) : toLocalDateInput(new Date()));
            setEndTime(endTime ? endTime.slice(0, 10) : toLocalDateInput(new Date()));
        } else {
            const sBase = startTime ? `${startTime.slice(0, 10)}T09:00` : toLocalDatetimeInput(new Date());
            const eBase = endTime ? `${endTime.slice(0, 10)}T10:00` : toLocalDatetimeInput(new Date());
            setStartTime(sBase);
            setEndTime(eBase);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !startTime) return;

        setSaving(true);
        setErrorMsg(null);
        try {
            const startIso = allDay
                ? new Date(`${startTime.slice(0, 10)}T00:00:00`).toISOString()
                : new Date(startTime).toISOString();

            const endIso = endTime
                ? allDay
                    ? new Date(`${endTime.slice(0, 10)}T23:59:59`).toISOString()
                    : new Date(endTime).toISOString()
                : null;

            const untilIso =
                recurrenceRule !== "NONE" && recurrenceUntil
                    ? new Date(`${recurrenceUntil}T23:59:59`).toISOString()
                    : null;

            const effectiveVisibility = isManager ? visibility : "PRIVATE";
            const payload = {
                title: title.trim(),
                description: description.trim() || null,
                entry_category: category,
                start_time: startIso,
                end_time: endIso,
                all_day: allDay,
                location: location.trim() || null,
                is_online: isOnline || useBuiltinVideo,
                meeting_link: isOnline && !useBuiltinVideo ? meetingLink.trim() || null : null,
                use_builtin_video: useBuiltinVideo,
                color_hex: colorHex,
                visibility: effectiveVisibility,
                recurrence_rule: recurrenceRule,
                recurrence_until: untilIso,
                reminders_minutes: reminderMinutes >= 0 ? [reminderMinutes] : [],
                attendee_user_ids:
                    effectiveVisibility !== "PRIVATE" && restrictToSelectedMembers
                        ? selectedAttendeeIds
                        : [],
                status,
            };

            if (editingItem && editingItem.source_type === "PLANNED_MEETING") {
                await apiClient.put(`/calendar/entries/${editingItem.source_id}`, payload);
            } else {
                await apiClient.post("/calendar/entries", payload);
            }

            onSaved();
            onClose();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || t("calendar_save_error", "Failed to save calendar entry."));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!editingItem || editingItem.source_type !== "PLANNED_MEETING") return;
        const isFinished =
            (editingItem.end_time ? parseUtcDate(editingItem.end_time) : parseUtcDate(editingItem.start_time)) <=
            new Date();
        const confirmMsg = isFinished
            ? t(
                "calendar_confirm_delete_finished",
                "This event/meeting has already finished. As an authorized officer, do you want to permanently delete this record?"
            )
            : t(
                "calendar_confirm_delete_future",
                "Are you sure you want to delete this planned future item?"
            );
        if (!window.confirm(confirmMsg)) return;

        setSaving(true);
        try {
            await apiClient.delete(`/calendar/entries/${editingItem.source_id}`);
            onSaved();
            onClose();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || "Failed to delete entry.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            sx={{ "& .MuiDialog-paper": { m: { xs: 1.5, sm: 2 }, borderRadius: 3.5 } }}
        >
            <DialogTitle sx={{ pb: 1 }}>
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {editingItem
                            ? t("calendar_edit_meeting_title", "Edit Planned Meeting / Schedule")
                            : t("calendar_new_meeting_title", "Schedule Meeting or Reminder")}
                    </Typography>
                    <IconButton onClick={onClose} size="small">
                        <CloseIcon />
                    </IconButton>
                </Stack>
            </DialogTitle>

            <Box component="form" onSubmit={handleSubmit}>
                <DialogContent sx={{ px: { xs: 2, sm: 3 }, pt: 1 }}>
                    {errorMsg && (
                        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                            {errorMsg}
                        </Alert>
                    )}

                    <Stack spacing={2.2}>
                        <TextField
                            fullWidth
                            required
                            label={t("calendar_title_label", "Add Title")}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Monthly Board Planning, Committee Sync"
                        />

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                            <TextField
                                fullWidth
                                select
                                label={t("calendar_category_label", "Category")}
                                value={category}
                                onChange={(e) => setCategory(e.target.value as CalendarEntryCategory)}
                            >
                                <MenuItem value="PLANNED_MEETING">{t("cal_cat_planned_meeting", "Planned Meeting")}</MenuItem>
                                <MenuItem value="BOARD_MEETING">{t("cal_cat_board_meeting", "Board Meeting")}</MenuItem>
                                <MenuItem value="COMMITTEE_MEETING">{t("cal_cat_committee", "Committee Meeting")}</MenuItem>
                                <MenuItem value="GENERAL_ASSEMBLY">{t("cal_cat_assembly", "General Assembly")}</MenuItem>
                                <MenuItem value="TASK_DEADLINE">{t("cal_cat_deadline", "Task / Deadline")}</MenuItem>
                                <MenuItem value="REMINDER">{t("cal_cat_reminder", "Reminder")}</MenuItem>
                                <MenuItem value="CLUB_HOLIDAY">{t("cal_cat_holiday", "Club Holiday / Observance")}</MenuItem>
                            </TextField>

                            <TextField
                                fullWidth
                                select
                                label={t("calendar_visibility_label", "Visibility")}
                                value={isManager ? visibility : "PRIVATE"}
                                disabled={!isManager}
                                onChange={(e) => setVisibility(e.target.value as CalendarVisibility)}
                                slotProps={{
                                    input: {
                                        startAdornment: <LockIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />,
                                    },
                                }}
                            >
                                <MenuItem value="CLUB_ALL">{t("cal_vis_club", "All Club Members")}</MenuItem>
                                <MenuItem value="BOARD_ONLY">{t("cal_vis_board", "Board & Officers Only")}</MenuItem>
                                <MenuItem value="PRIVATE">{t("cal_vis_private", "Private (Only Me)")}</MenuItem>
                            </TextField>
                        </Stack>

                        <FormControlLabel
                            control={
                                <Switch
                                    checked={allDay}
                                    onChange={(e) => handleAllDayToggle(e.target.checked)}
                                    color="primary"
                                />
                            }
                            label={
                                <Typography variant="body1" sx={{ fontWeight: 700 }}>
                                    {t("calendar_all_day", "All-day event")}
                                </Typography>
                            }
                        />

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                            <TextField
                                fullWidth
                                required
                                type={allDay ? "date" : "datetime-local"}
                                label={t("start_time_label", "Start Date & Time")}
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                            <TextField
                                fullWidth
                                type={allDay ? "date" : "datetime-local"}
                                label={t("end_time_label", "End Date & Time")}
                                value={endTime}
                                onChange={(e) => setEndTime(e.target.value)}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Stack>

                        {/* Recurrence Controls */}
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                            <TextField
                                fullWidth
                                select
                                label={t("calendar_repeat_label", "Repeat")}
                                value={recurrenceRule}
                                onChange={(e) => setRecurrenceRule(e.target.value as RecurrenceRule)}
                                slotProps={{
                                    input: {
                                        startAdornment: <RepeatIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />,
                                    },
                                }}
                            >
                                <MenuItem value="NONE">{t("cal_rec_none", "Does not repeat")}</MenuItem>
                                <MenuItem value="DAILY">{t("cal_rec_daily", "Daily")}</MenuItem>
                                <MenuItem value="WEEKLY">{t("cal_rec_weekly", "Weekly")}</MenuItem>
                                <MenuItem value="BIWEEKLY">{t("cal_rec_biweekly", "Every 2 Weeks")}</MenuItem>
                                <MenuItem value="MONTHLY">{t("cal_rec_monthly", "Monthly")}</MenuItem>
                                <MenuItem value="YEARLY">{t("cal_rec_yearly", "Yearly")}</MenuItem>
                            </TextField>

                            {recurrenceRule !== "NONE" && (
                                <TextField
                                    fullWidth
                                    type="date"
                                    label={t("calendar_repeat_until", "Repeat Until (Optional)")}
                                    value={recurrenceUntil}
                                    onChange={(e) => setRecurrenceUntil(e.target.value)}
                                    slotProps={{ inputLabel: { shrink: true } }}
                                />
                            )}
                        </Stack>

                        <Divider />

                        {/* Video & Selected Members Controls */}
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={useBuiltinVideo}
                                        onChange={(e) => {
                                            setUseBuiltinVideo(e.target.checked);
                                            if (e.target.checked) setIsOnline(true);
                                        }}
                                        color="primary"
                                    />
                                }
                                label={
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                        <VideoCallIcon fontSize="small" color="primary" />
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                            {t("cal_builtin_video", "ChatUp Video Room")}
                                        </Typography>
                                    </Box>
                                }
                            />

                            {!useBuiltinVideo && (
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={isOnline}
                                            onChange={(e) => setIsOnline(e.target.checked)}
                                            color="primary"
                                        />
                                    }
                                    label={t("online_event_checkbox", "External Online Meeting")}
                                />
                            )}
                        </Stack>

                        {isManager && visibility !== "PRIVATE" && (
                            <Box>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={restrictToSelectedMembers}
                                            onChange={(e) => setRestrictToSelectedMembers(e.target.checked)}
                                            color="secondary"
                                        />
                                    }
                                    label={
                                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                                            <GroupsIcon fontSize="small" color="secondary" />
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                {t("cal_call_selected_members_toggle", "Select Specific Members to Call / Invite")}
                                            </Typography>
                                        </Box>
                                    }
                                />

                                {restrictToSelectedMembers && (
                                    <Box sx={{ mt: 1 }}>
                                        <MemberPickerBox
                                            selectedIds={selectedAttendeeIds}
                                            onChange={setSelectedAttendeeIds}
                                            title={t("call_select_members_label", "Select Members")}
                                            helperText={t(
                                                "cal_selected_members_hint",
                                                "Only selected members will be called when starting the meeting video call."
                                            )}
                                            maxHeight={200}
                                        />
                                    </Box>
                                )}
                            </Box>
                        )}

                        {isOnline && !useBuiltinVideo && (
                            <TextField
                                fullWidth
                                label={t("meeting_link_label", "Online Meeting Link")}
                                value={meetingLink}
                                onChange={(e) => setMeetingLink(e.target.value)}
                                placeholder="https://meet.google.com/... or Zoom link"
                            />
                        )}

                        <TextField
                            fullWidth
                            label={t("location_label", "Location / Venue")}
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="e.g. Helsinki Club Hall or Online"
                        />

                        {/* Color Swatches & Reminder */}
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                            <Box sx={{ flex: 1 }}>
                                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 800, display: "block", mb: 0.8 }}>
                                    {t("calendar_color_label", "Calendar Color")}
                                </Typography>
                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                                    {GOOGLE_CALENDAR_COLORS.map((c) => {
                                        const active = colorHex.toUpperCase() === c.hex.toUpperCase();
                                        return (
                                            <Tooltip key={c.hex} title={c.label}>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => setColorHex(c.hex)}
                                                    sx={{
                                                        width: 32,
                                                        height: 32,
                                                        bgcolor: c.hex,
                                                        color: c.hex === "#F2A900" ? "#002F6C" : "#FFFFFF",
                                                        border: active ? "3px solid" : "1px solid rgba(0,0,0,0.2)",
                                                        borderColor: active ? "text.primary" : "rgba(0,0,0,0.2)",
                                                        "&:hover": { bgcolor: c.hex, opacity: 0.9 },
                                                    }}
                                                >
                                                    {active && <CheckIcon fontSize="small" />}
                                                </IconButton>
                                            </Tooltip>
                                        );
                                    })}
                                </Box>
                            </Box>

                            <TextField
                                select
                                label={t("calendar_reminder_label", "Notification")}
                                value={reminderMinutes}
                                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                                sx={{ minWidth: { xs: "100%", sm: 190 } }}
                                slotProps={{
                                    input: {
                                        startAdornment: <NotificationsNoneIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />,
                                    },
                                }}
                            >
                                <MenuItem value={-1}>{t("cal_rem_none", "No notification")}</MenuItem>
                                <MenuItem value={15}>{t("cal_rem_15m", "15 minutes before")}</MenuItem>
                                <MenuItem value={30}>{t("cal_rem_30m", "30 minutes before")}</MenuItem>
                                <MenuItem value={60}>{t("cal_rem_1h", "1 hour before")}</MenuItem>
                                <MenuItem value={1440}>{t("cal_rem_1d", "1 day before")}</MenuItem>
                            </TextField>
                        </Stack>

                        <TextField
                            fullWidth
                            select
                            label={t("calendar_status_label", "Status")}
                            value={status}
                            onChange={(e) => setStatus(e.target.value as CalendarEntryStatus)}
                        >
                            <MenuItem value="CONFIRMED">{t("cal_status_confirmed", "Confirmed")}</MenuItem>
                            <MenuItem value="TENTATIVE">{t("cal_status_tentative", "Tentative")}</MenuItem>
                            <MenuItem value="CANCELLED">{t("cal_status_cancelled", "Cancelled")}</MenuItem>
                        </TextField>

                        <TextField
                            fullWidth
                            multiline
                            rows={2}
                            label={t("description_label", "Agenda / Description")}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Meeting agenda, preparation notes, participants..."
                        />
                    </Stack>
                </DialogContent>

                <DialogActions sx={{ p: 2.5, justifyContent: "space-between" }}>
                    {editingItem && editingItem.source_type === "PLANNED_MEETING" && editingItem.can_delete ? (
                        <Button
                            color="error"
                            startIcon={<DeleteIcon />}
                            onClick={handleDelete}
                            disabled={saving}
                            sx={{ fontWeight: 800, minHeight: 44 }}
                        >
                            {t("delete_btn", "Delete")}
                        </Button>
                    ) : (
                        <Box />
                    )}

                    <Stack direction="row" spacing={1.5}>
                        <Button onClick={onClose} disabled={saving} sx={{ minHeight: 44 }}>
                            {t("cancel_btn", "Cancel")}
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            color="primary"
                            disabled={saving}
                            sx={{ fontWeight: 800, minHeight: 44, px: 3 }}
                        >
                            {saving ? <CircularProgress size={22} color="inherit" /> : t("save_changes_btn", "Save")}
                        </Button>
                    </Stack>
                </DialogActions>
            </Box>
        </Dialog>
    );
};