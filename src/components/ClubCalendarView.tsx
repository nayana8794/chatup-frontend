// chatup/frontend/src/components/ClubCalendarView.tsx
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
    Box,
    Paper,
    Stack,
    Typography,
    Button,
    IconButton,
    TextField,
    Chip,
    Checkbox,
    FormControlLabel,
    Select,
    MenuItem,
    Menu,
    Drawer,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Divider,
    Tooltip,
    CircularProgress,
    useTheme,
    useMediaQuery,
} from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import TodayIcon from "@mui/icons-material/Today";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import FilterListIcon from "@mui/icons-material/FilterList";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import RepeatIcon from "@mui/icons-material/Repeat";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import EventIcon from "@mui/icons-material/Event";
import EventNoteIcon from "@mui/icons-material/EventNote";
import { useTranslation } from "react-i18next";
import apiClient from "../api/client";
import {
    type CalendarUnifiedItem,
    type CalendarViewMode,
    formatDateKey,
    getContrastTextColor,
    isSameCalendarDay,
    parseUtcDate,
} from "../utils/calendarUtils";

interface ClubCalendarViewProps {
    items: CalendarUnifiedItem[];
    loading: boolean;
    canManageEvents: boolean;
    onRangeChange: (start: Date, end: Date) => void;
    onSelectItem: (item: CalendarUnifiedItem) => void;
    onQuickCreateMeeting: (startDate: Date, allDay?: boolean) => void;
    onQuickCreateClubEvent: (startDate: Date) => void;
    onMoveItem: (item: CalendarUnifiedItem, newStart: Date) => Promise<void>;
}

const HOUR_HEIGHT = 54;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const CATEGORY_LAYERS = [
    { key: "REGULAR_MEETING", labelKey: "cal_layer_regular", defaultLabel: "Regular Meetings", color: "#002F6C" },
    { key: "BOARD_MEETING", labelKey: "cal_layer_board", defaultLabel: "Board Meetings", color: "#C2185B" },
    { key: "PLANNED_MEETING", labelKey: "cal_layer_planned", defaultLabel: "Planned & Committee Meetings", color: "#1E88E5" },
    { key: "CHARITY_PROJECT", labelKey: "cal_layer_charity", defaultLabel: "Charity & Service Projects", color: "#2E7D32" },
    { key: "SOCIAL_EVENT", labelKey: "cal_layer_social", defaultLabel: "Social Gatherings", color: "#E65100" },
    { key: "PROPOSAL", labelKey: "cal_layer_proposals", defaultLabel: "Event Proposals (Tentative)", color: "#8E24AA" },
    { key: "MEETING_MINUTE", labelKey: "cal_layer_minutes", defaultLabel: "Meeting Minutes Archive", color: "#546E7A" },
    { key: "REMINDER", labelKey: "cal_layer_reminders", defaultLabel: "Reminders, Tasks & Holidays", color: "#00897B" },
];

const getAppLocale = (language?: string): string => {
    const lang = (language || "en").toLowerCase();
    if (lang.startsWith("fi")) return "fi-FI";
    if (lang.startsWith("sv") || lang.startsWith("sw")) return "sv-SE";
    if (lang.startsWith("de")) return "de-DE";
    return "en-GB";
};

const capitalizeFirst = (value: string): string =>
    value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

const getMondayStartOfWeek = (date: Date): Date => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
};

const mapCategoryToLayer = (item: CalendarUnifiedItem): string => {
    if (item.source_type === "PROPOSAL") return "PROPOSAL";
    if (item.source_type === "MEETING_MINUTE") return "MEETING_MINUTE";
    if (["COMMITTEE_MEETING", "GENERAL_ASSEMBLY"].includes(item.category)) return "PLANNED_MEETING";
    if (["TASK_DEADLINE", "CLUB_HOLIDAY"].includes(item.category)) return "REMINDER";
    return item.category;
};

export const ClubCalendarView: React.FC<ClubCalendarViewProps> = ({
    items,
    loading,
    canManageEvents,
    onRangeChange,
    onSelectItem,
    onQuickCreateMeeting,
    onQuickCreateClubEvent,
    onMoveItem,
}) => {
    const { t, i18n } = useTranslation();
    const appLocale = useMemo(() => getAppLocale(i18n.language), [i18n.language]);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));

    const [viewMode, setViewMode] = useState<CalendarViewMode>(() => (isMobile ? "schedule" : "month"));
    const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
    const [miniMonthDate, setMiniMonthDate] = useState<Date>(() => new Date());
    const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => !isMobile);
    const [searchText, setSearchText] = useState("");
    const [createAnchorEl, setCreateAnchorEl] = useState<null | HTMLElement>(null);
    const [overflowDay, setOverflowDay] = useState<{ date: Date; items: CalendarUnifiedItem[] } | null>(null);
    const [draggedItem, setDraggedItem] = useState<CalendarUnifiedItem | null>(null);
    const [nowTick, setNowTick] = useState<Date>(() => new Date());

    const [enabledLayers, setEnabledLayers] = useState<Record<string, boolean>>(() => {
        const init: Record<string, boolean> = {};
        CATEGORY_LAYERS.forEach((l) => {
            init[l.key] = true;
        });
        return init;
    });

    const timelineScrollRef = useRef<HTMLDivElement>(null);

    // Update red current-time indicator every minute
    useEffect(() => {
        const timer = setInterval(() => setNowTick(new Date()), 60000);
        return () => clearInterval(timer);
    }, []);

    // Auto-scroll Week/Day view to 07:00
    useEffect(() => {
        if ((viewMode === "week" || viewMode === "day") && timelineScrollRef.current) {
            timelineScrollRef.current.scrollTop = 7 * HOUR_HEIGHT;
        }
    }, [viewMode]);

    // Notify parent when visible window changes
    useEffect(() => {
        const start = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
        const end = new Date(currentDate.getFullYear(), currentDate.getMonth() + 2, 0, 23, 59, 59);
        onRangeChange(start, end);
    }, [currentDate, onRangeChange]);

    const handleDownloadIcs = async () => {
        try {
            const res = await apiClient.get("/calendar/export.ics", { responseType: "blob" });
            const blob = new Blob([res.data], { type: "text/calendar;charset=utf-8" });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "chatup-club-calendar.ics";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error(err);
        }
    };

    const filteredItems = useMemo(() => {
        const q = searchText.trim().toLowerCase();
        return items.filter((item) => {
            const layer = mapCategoryToLayer(item);
            if (enabledLayers[layer] === false) return false;
            if (!q) return true;
            return (
                item.title.toLowerCase().includes(q) ||
                (item.location || "").toLowerCase().includes(q) ||
                (item.description || "").toLowerCase().includes(q) ||
                (item.organizer_name || "").toLowerCase().includes(q)
            );
        });
    }, [items, enabledLayers, searchText]);

    // Index items by YYYY-MM-DD for Month & Mini-Month grids
    const itemsByDayKey = useMemo(() => {
        const map: Record<string, CalendarUnifiedItem[]> = {};
        filteredItems.forEach((item) => {
            const s = parseUtcDate(item.start_time);
            const key = formatDateKey(s);
            if (!map[key]) map[key] = [];
            map[key].push(item);
        });
        return map;
    }, [filteredItems]);

    const navigatePeriod = useCallback(
        (direction: -1 | 1) => {
            setCurrentDate((prev) => {
                const d = new Date(prev);
                if (viewMode === "month" || viewMode === "schedule") {
                    d.setMonth(d.getMonth() + direction);
                } else if (viewMode === "week") {
                    d.setDate(d.getDate() + 7 * direction);
                } else {
                    d.setDate(d.getDate() + direction);
                }
                setMiniMonthDate(new Date(d.getFullYear(), d.getMonth(), 1));
                return d;
            });
        },
        [viewMode]
    );

    const handleGoToday = () => {
        const today = new Date();
        setCurrentDate(today);
        setMiniMonthDate(today);
    };

    // Build 42-day Month Grid (Mon -> Sun)
    const monthGridDays = useMemo(() => {
        const firstOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
        const gridStart = getMondayStartOfWeek(firstOfMonth);
        return Array.from({ length: 42 }, (_, idx) => {
            const d = new Date(gridStart);
            d.setDate(gridStart.getDate() + idx);
            return d;
        });
    }, [currentDate]);

    // Build Mini-Month 42-day Grid
    const miniMonthDays = useMemo(() => {
        const firstOfMonth = new Date(miniMonthDate.getFullYear(), miniMonthDate.getMonth(), 1);
        const gridStart = getMondayStartOfWeek(firstOfMonth);
        return Array.from({ length: 42 }, (_, idx) => {
            const d = new Date(gridStart);
            d.setDate(gridStart.getDate() + idx);
            return d;
        });
    }, [miniMonthDate]);

    // Build Week Days (Mon -> Sun)
    const weekDays = useMemo(() => {
        const start = getMondayStartOfWeek(currentDate);
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(start);
            d.setDate(start.getDate() + i);
            return d;
        });
    }, [currentDate]);

    // Dynamic Toolbar Header Label
    const headerTitle = useMemo(() => {
        if (viewMode === "month" || viewMode === "schedule") {
            return capitalizeFirst(
                currentDate.toLocaleDateString(appLocale, {
                    month: isMobile ? "short" : "long",
                    year: "numeric",
                })
            );
        }
        if (viewMode === "day") {
            return capitalizeFirst(
                currentDate.toLocaleDateString(appLocale, {
                    weekday: "short",
                    month: isMobile ? "short" : "long",
                    day: "numeric",
                    year: "numeric",
                })
            );
        }
        const first = weekDays[0];
        const last = weekDays[6];
        const sameMonth = first.getMonth() === last.getMonth();
        return sameMonth
            ? `${capitalizeFirst(first.toLocaleDateString(appLocale, { month: "short" }))} ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`
            : `${capitalizeFirst(first.toLocaleDateString(appLocale, { month: "short", day: "numeric" }))} – ${capitalizeFirst(
                last.toLocaleDateString(appLocale, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                })
            )}`;
    }, [viewMode, currentDate, weekDays, appLocale, isMobile]);

    const handleDropOnDay = async (targetDay: Date, hourOverride?: number) => {
        if (!draggedItem || !draggedItem.can_move) return;
        const orig = parseUtcDate(draggedItem.start_time);
        const target = new Date(
            targetDay.getFullYear(),
            targetDay.getMonth(),
            targetDay.getDate(),
            hourOverride !== undefined ? hourOverride : orig.getHours(),
            hourOverride !== undefined ? 0 : orig.getMinutes(),
            0
        );
        const now = new Date();
        const isTargetPast = draggedItem.all_day
            ? new Date(target.getFullYear(), target.getMonth(), target.getDate(), 23, 59, 59) < now
            : target <= now;

        setDraggedItem(null);

        if (isTargetPast) {
            alert(
                t(
                    "cal_cannot_move_to_past",
                    "Events and meetings cannot be moved to a past date or time."
                )
            );
            return;
        }

        await onMoveItem(draggedItem, target);
    };

    const weekdayHeaders = useMemo(() => {
        const base = getMondayStartOfWeek(new Date());
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(base);
            d.setDate(base.getDate() + i);
            return capitalizeFirst(d.toLocaleDateString(appLocale, { weekday: "short" }));
        });
    }, [appLocale]);

    // Sidebar Content (used both in Desktop panel & Mobile Drawer)
    const sidebarContent = (
        <Box sx={{ width: 260, p: 2 }}>
            {/* Create Button inside Sidebar */}
            <Button
                fullWidth
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                onClick={(e) => {
                    if (canManageEvents) {
                        setCreateAnchorEl(e.currentTarget);
                    } else {
                        onQuickCreateMeeting(currentDate, false);
                    }
                }}
                sx={{
                    mb: 2.5,
                    minHeight: 48,
                    borderRadius: 6,
                    fontWeight: 900,
                    boxShadow: 3,
                }}
            >
                {t("cal_create_btn", "Create")}
            </Button>

            {/* Mini-Month Navigator */}
            <Box sx={{ mb: 2.5 }}>
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                    <Typography variant="subtitle2" noWrap sx={{ fontWeight: 800 }}>
                        {capitalizeFirst(
                            miniMonthDate.toLocaleDateString(appLocale, { month: "short", year: "numeric" })
                        )}
                    </Typography>
                    <Stack direction="row">
                        <IconButton
                            size="small"
                            onClick={() =>
                                setMiniMonthDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                            }
                        >
                            <ChevronLeftIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                            size="small"
                            onClick={() =>
                                setMiniMonthDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                            }
                        >
                            <ChevronRightIcon fontSize="small" />
                        </IconButton>
                    </Stack>
                </Stack>

                <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 0.2, mb: 0.5 }}>
                    {weekdayHeaders.map((wd, idx) => (
                        <Typography
                            key={idx}
                            variant="caption"
                            color="text.secondary"
                            sx={{ textAlign: "center", fontWeight: 800, fontSize: "0.68rem" }}
                        >
                            {wd.slice(0, 2)}
                        </Typography>
                    ))}
                </Box>

                <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 0.3 }}>
                    {miniMonthDays.map((day, idx) => {
                        const inMonth = day.getMonth() === miniMonthDate.getMonth();
                        const isToday = isSameCalendarDay(day, nowTick);
                        const isSelected = isSameCalendarDay(day, currentDate);
                        const hasItems = (itemsByDayKey[formatDateKey(day)] || []).length > 0;

                        return (
                            <Box
                                key={idx}
                                onClick={() => {
                                    setCurrentDate(day);
                                    if (isMobile) setSidebarOpen(false);
                                }}
                                sx={{
                                    height: 30,
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    borderRadius: "50%",
                                    cursor: "pointer",
                                    bgcolor: isToday
                                        ? "primary.main"
                                        : isSelected
                                            ? "action.selected"
                                            : "transparent",
                                    color: isToday
                                        ? "primary.contrastText"
                                        : inMonth
                                            ? "text.primary"
                                            : "text.disabled",
                                    fontWeight: isToday || isSelected ? 900 : 500,
                                    fontSize: "0.75rem",
                                    "&:hover": { bgcolor: isToday ? "primary.dark" : "action.hover" },
                                }}
                            >
                                <span>{day.getDate()}</span>
                                {hasItems && !isToday && (
                                    <Box
                                        sx={{
                                            width: 4,
                                            height: 4,
                                            borderRadius: "50%",
                                            bgcolor: "secondary.main",
                                        }}
                                    />
                                )}
                            </Box>
                        );
                    })}
                </Box>
            </Box>

            <Divider sx={{ my: 2 }} />

            {/* My Calendars Category Filters */}
            <Typography variant="subtitle2" sx={{ fontWeight: 900, mb: 1 }}>
                {t("cal_my_calendars", "Club Calendars")}
            </Typography>
            <Stack spacing={0.3}>
                {CATEGORY_LAYERS.map((layer) => (
                    <FormControlLabel
                        key={layer.key}
                        control={
                            <Checkbox
                                size="small"
                                checked={enabledLayers[layer.key] !== false}
                                onChange={(e) =>
                                    setEnabledLayers((prev) => ({
                                        ...prev,
                                        [layer.key]: e.target.checked,
                                    }))
                                }
                                sx={{
                                    color: layer.color,
                                    "&.Mui-checked": { color: layer.color },
                                    p: 0.6,
                                }}
                            />
                        }
                        label={
                            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: "0.85rem" }}>
                                {t(layer.labelKey, layer.defaultLabel)}
                            </Typography>
                        }
                        sx={{ mx: 0 }}
                    />
                ))}
            </Stack>
        </Box>
    );

    // Helper for rendering Week / Day hourly timeline
    const renderTimeGrid = (daysToRender: Date[]) => {
        const currentMinutes = nowTick.getHours() * 60 + nowTick.getMinutes();
        const redLineTop = (currentMinutes / 60) * HOUR_HEIGHT;

        return (
            <Box sx={{ overflowX: "auto" }}>
                <Box sx={{ minWidth: daysToRender.length > 1 ? 680 : "100%" }}>
                    {/* Sticky Day Headers + All-Day Row */}
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: `60px repeat(${daysToRender.length}, minmax(0, 1fr))`,
                            borderBottom: 1,
                            borderColor: "divider",
                            bgcolor: "background.paper",
                        }}
                    >
                        <Box sx={{ p: 1, borderRight: 1, borderColor: "divider" }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                                {t("cal_all_day_short", "All day")}
                            </Typography>
                        </Box>

                        {daysToRender.map((d, idx) => {
                            const isToday = isSameCalendarDay(d, nowTick);
                            const dayKey = formatDateKey(d);
                            const allDayItems = (itemsByDayKey[dayKey] || []).filter((it) => it.all_day);

                            return (
                                <Box
                                    key={idx}
                                    sx={{
                                        p: 0.8,
                                        borderRight: idx < daysToRender.length - 1 ? 1 : 0,
                                        borderColor: "divider",
                                        textAlign: "center",
                                    }}
                                >
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 800,
                                            color: isToday ? "primary.main" : "text.secondary",
                                            display: "block",
                                        }}
                                    >
                                        {d.toLocaleDateString(appLocale, { weekday: "short" }).toUpperCase()}
                                    </Typography>
                                    <Box
                                        sx={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            width: 34,
                                            height: 34,
                                            borderRadius: "50%",
                                            bgcolor: isToday ? "primary.main" : "transparent",
                                            color: isToday ? "primary.contrastText" : "text.primary",
                                            fontWeight: 900,
                                            fontSize: "1rem",
                                            mb: allDayItems.length > 0 ? 0.5 : 0,
                                        }}
                                    >
                                        {d.getDate()}
                                    </Box>
                                    <Stack spacing={0.4}>
                                        {allDayItems.map((it) => (
                                            <Box
                                                key={it.id}
                                                onClick={() => onSelectItem(it)}
                                                sx={{
                                                    px: 0.8,
                                                    py: 0.3,
                                                    borderRadius: 1,
                                                    bgcolor: it.color_hex,
                                                    color: getContrastTextColor(it.color_hex),
                                                    fontSize: "0.75rem",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    overflow: "hidden",
                                                    textOverflow: "ellipsis",
                                                    whiteSpace: "nowrap",
                                                    textAlign: "left",
                                                }}
                                            >
                                                {it.title}
                                            </Box>
                                        ))}
                                    </Stack>
                                </Box>
                            );
                        })}
                    </Box>

                    {/* Scrollable 24-Hour Body */}
                    <Box
                        ref={timelineScrollRef}
                        sx={{
                            maxHeight: { xs: 500, md: 620 },
                            overflowY: "auto",
                            position: "relative",
                        }}
                    >
                        <Box
                            sx={{
                                display: "grid",
                                gridTemplateColumns: `60px repeat(${daysToRender.length}, minmax(0, 1fr))`,
                                position: "relative",
                                height: 24 * HOUR_HEIGHT,
                            }}
                        >
                            {/* Hour Labels Column */}
                            <Box sx={{ borderRight: 1, borderColor: "divider" }}>
                                {HOURS.map((h) => (
                                    <Box
                                        key={h}
                                        sx={{
                                            height: HOUR_HEIGHT,
                                            pr: 1,
                                            textAlign: "right",
                                            borderBottom: "1px dashed",
                                            borderColor: "divider",
                                        }}
                                    >
                                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.7rem", fontWeight: 700 }}>
                                            {String(h).padStart(2, "0")}:00
                                        </Typography>
                                    </Box>
                                ))}
                            </Box>

                            {/* Day Columns */}
                            {daysToRender.map((d, colIdx) => {
                                const isToday = isSameCalendarDay(d, nowTick);
                                const dayKey = formatDateKey(d);
                                const timedItems = (itemsByDayKey[dayKey] || []).filter((it) => !it.all_day);

                                return (
                                    <Box
                                        key={colIdx}
                                        sx={{
                                            position: "relative",
                                            borderRight: colIdx < daysToRender.length - 1 ? 1 : 0,
                                            borderColor: "divider",
                                        }}
                                    >
                                        {HOURS.map((h) => (
                                            <Box
                                                key={h}
                                                onClick={() => {
                                                    const slot = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0);
                                                    onQuickCreateMeeting(slot, false);
                                                }}
                                                onDragOver={(e) => {
                                                    if (draggedItem?.can_move) e.preventDefault();
                                                }}
                                                onDrop={() => handleDropOnDay(d, h)}
                                                sx={{
                                                    height: HOUR_HEIGHT,
                                                    borderBottom: "1px solid",
                                                    borderColor: "divider",
                                                    cursor: "pointer",
                                                    "&:hover": { bgcolor: "action.hover" },
                                                }}
                                            />
                                        ))}

                                        {/* Red Current Time Line */}
                                        {isToday && (
                                            <Box
                                                sx={{
                                                    position: "absolute",
                                                    top: redLineTop,
                                                    left: 0,
                                                    right: 0,
                                                    height: "2px",
                                                    bgcolor: "#EA4335",
                                                    zIndex: 5,
                                                    pointerEvents: "none",
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        width: 10,
                                                        height: 10,
                                                        borderRadius: "50%",
                                                        bgcolor: "#EA4335",
                                                        position: "absolute",
                                                        left: -5,
                                                        top: -4,
                                                    }}
                                                />
                                            </Box>
                                        )}

                                        {/* Timed Event Blocks */}
                                        {timedItems.map((it, itemIdx) => {
                                            const s = parseUtcDate(it.start_time);
                                            const e = it.end_time
                                                ? parseUtcDate(it.end_time)
                                                : new Date(s.getTime() + 3600000);
                                            const startMins = s.getHours() * 60 + s.getMinutes();
                                            const durMins = Math.max(30, (e.getTime() - s.getTime()) / 60000);
                                            const topPx = (startMins / 60) * HOUR_HEIGHT;
                                            const heightPx = Math.min((durMins / 60) * HOUR_HEIGHT, 24 * HOUR_HEIGHT - topPx);

                                            return (
                                                <Box
                                                    key={it.id}
                                                    draggable={it.can_move}
                                                    onDragStart={() => {
                                                        if (it.can_move) setDraggedItem(it);
                                                    }}
                                                    onClick={(ev) => {
                                                        ev.stopPropagation();
                                                        onSelectItem(it);
                                                    }}
                                                    sx={{
                                                        position: "absolute",
                                                        top: topPx + 1,
                                                        left: `${4 + (itemIdx % 2) * 4}%`,
                                                        right: 4,
                                                        height: Math.max(26, heightPx - 2),
                                                        bgcolor: it.color_hex,
                                                        color: getContrastTextColor(it.color_hex),
                                                        borderRadius: 1.5,
                                                        px: 1,
                                                        py: 0.4,
                                                        zIndex: 3,
                                                        cursor: it.can_move ? "grab" : "pointer",
                                                        overflow: "hidden",
                                                        boxShadow: 2,
                                                        border: "1px solid rgba(255,255,255,0.25)",
                                                        opacity: it.status === "CANCELLED" ? 0.55 : 1,
                                                        textDecoration: it.status === "CANCELLED" ? "line-through" : "none",
                                                        "&:hover": { filter: "brightness(1.06)", zIndex: 6 },
                                                    }}
                                                >
                                                    <Typography variant="caption" sx={{ fontWeight: 800, display: "block", lineHeight: 1.2 }}>
                                                        {it.title}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ fontSize: "0.68rem", opacity: 0.9 }}>
                                                        {s.toLocaleTimeString(appLocale, { hour: "2-digit", minute: "2-digit" })}
                                                        {it.location ? ` • ${it.location}` : ""}
                                                    </Typography>
                                                </Box>
                                            );
                                        })}
                                    </Box>
                                );
                            })}
                        </Box>
                    </Box>
                </Box>
            </Box>
        );
    };

    // Agenda / Schedule View Dates
    const agendaGroups = useMemo(() => {
        const grouped: Record<string, { date: Date; items: CalendarUnifiedItem[] }> = {};
        filteredItems.forEach((it) => {
            const d = parseUtcDate(it.start_time);
            const key = formatDateKey(d);
            if (!grouped[key]) {
                grouped[key] = { date: new Date(d.getFullYear(), d.getMonth(), d.getDate()), items: [] };
            }
            grouped[key].items.push(it);
        });
        return Object.values(grouped).sort((a, b) => a.date.getTime() - b.date.getTime());
    }, [filteredItems]);

    return (
        <Paper elevation={3} sx={{ borderRadius: 3.5, overflow: "hidden", bgcolor: "background.paper" }}>
            {/* ================= CALENDAR TOP TOOLBAR ================= */}
            <Box sx={{ p: { xs: 1.5, sm: 2 }, borderBottom: 1, borderColor: "divider" }}>
                <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={1.5}
                    sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", md: "center" } }}
                >
                    {/* Left: Sidebar toggle, Today, Prev/Next, Title */}
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            flexWrap: "nowrap",
                            gap: { xs: 0.5, sm: 0.8 },
                            minWidth: 0,
                            width: { xs: "100%", md: "auto" },
                        }}
                    >
                        <Tooltip title={t("cal_toggle_filters", "Toggle Filters & Mini Calendar")}>
                            <IconButton
                                onClick={() => setSidebarOpen((p) => !p)}
                                sx={{
                                    minWidth: { xs: 36, sm: 44 },
                                    minHeight: { xs: 36, sm: 44 },
                                    p: { xs: 0.75, sm: 1 },
                                    flexShrink: 0,
                                }}
                            >
                                <FilterListIcon />
                            </IconButton>
                        </Tooltip>

                        <Button
                            variant="outlined"
                            size="small"
                            startIcon={<TodayIcon />}
                            onClick={handleGoToday}
                            sx={{
                                fontWeight: 800,
                                minHeight: { xs: 36, sm: 42 },
                                px: { xs: 1, sm: 1.5 },
                                borderRadius: 2,
                                flexShrink: 0,
                                whiteSpace: "nowrap",
                            }}
                        >
                            {t("cal_today_btn", "Today")}
                        </Button>

                        <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                            <IconButton
                                onClick={() => navigatePeriod(-1)}
                                sx={{ minWidth: { xs: 34, sm: 40 }, minHeight: { xs: 34, sm: 40 }, p: { xs: 0.5, sm: 1 } }}
                            >
                                <ChevronLeftIcon />
                            </IconButton>
                            <IconButton
                                onClick={() => navigatePeriod(1)}
                                sx={{ minWidth: { xs: 34, sm: 40 }, minHeight: { xs: 34, sm: 40 }, p: { xs: 0.5, sm: 1 } }}
                            >
                                <ChevronRightIcon />
                            </IconButton>
                        </Box>

                        <Typography
                            variant="h6"
                            noWrap
                            sx={{
                                fontWeight: 900,
                                fontSize: { xs: "0.95rem", sm: "1.2rem" },
                                minWidth: 0,
                                flex: { xs: "1 1 0%", md: "0 1 auto" },
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {headerTitle}
                        </Typography>
                    </Box>

                    {/* Right: Full-width Search on mobile + View Switcher, Export .ics, + Create */}
                    <Box
                        sx={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: 1.2,
                            width: { xs: "100%", md: "auto" },
                        }}
                    >
                        <TextField
                            size="small"
                            placeholder={t("cal_search_placeholder", "Search events & meetings...")}
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            sx={{
                                flex: { xs: "1 1 100%", sm: "0 1 220px" },
                                minWidth: 0,
                                "& .MuiInputBase-root": { minHeight: 44 },
                            }}
                            slotProps={{
                                input: {
                                    startAdornment: <SearchIcon fontSize="small" sx={{ mr: 0.8, color: "text.secondary" }} />,
                                    endAdornment: searchText ? (
                                        <IconButton size="small" onClick={() => setSearchText("")}>
                                            <CloseIcon fontSize="small" />
                                        </IconButton>
                                    ) : undefined,
                                },
                            }}
                        />

                        <Box
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                                flex: { xs: "1 1 100%", sm: "0 0 auto" },
                                justifyContent: { xs: "space-between", sm: "flex-end" },
                            }}
                        >
                            <Select
                                size="small"
                                value={viewMode}
                                onChange={(e) => setViewMode(e.target.value as CalendarViewMode)}
                                sx={{
                                    flex: { xs: 1, sm: "initial" },
                                    minWidth: 110,
                                    height: 44,
                                    fontWeight: 800,
                                    borderRadius: 2,
                                }}
                            >
                                <MenuItem value="month">{t("cal_view_month", "Month")}</MenuItem>
                                <MenuItem value="week">{t("cal_view_week", "Week")}</MenuItem>
                                <MenuItem value="day">{t("cal_view_day", "Day")}</MenuItem>
                                <MenuItem value="schedule">{t("cal_view_schedule", "Schedule")}</MenuItem>
                            </Select>

                            <Tooltip title={t("cal_export_ics_tooltip", "Export .ics (Calendar Sync)")}>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    startIcon={<FileDownloadIcon />}
                                    onClick={handleDownloadIcs}
                                    sx={{ minHeight: 44, fontWeight: 800, borderRadius: 2, flexShrink: 0 }}
                                >
                                    .ics
                                </Button>
                            </Tooltip>

                            <Button
                                variant="contained"
                                color="primary"
                                size="small"
                                startIcon={<AddIcon />}
                                onClick={(e) => {
                                    if (canManageEvents) {
                                        setCreateAnchorEl(e.currentTarget);
                                    } else {
                                        onQuickCreateMeeting(currentDate, false);
                                    }
                                }}
                                sx={{ minHeight: 44, fontWeight: 900, borderRadius: 2.5, px: 2, flexShrink: 0 }}
                            >
                                {t("cal_create_btn", "Create")}
                            </Button>
                        </Box>
                    </Box>
                </Stack>
            </Box>

            {/* + Create Split Menu */}
            <Menu
                anchorEl={createAnchorEl}
                open={Boolean(createAnchorEl)}
                onClose={() => setCreateAnchorEl(null)}
            >
                <MenuItem
                    onClick={() => {
                        setCreateAnchorEl(null);
                        onQuickCreateMeeting(currentDate, false);
                    }}
                    sx={{ py: 1.5, fontWeight: 700, gap: 1.2 }}
                >
                    <EventNoteIcon color="primary" />
                    {t("cal_create_planned_meeting", "Planned Meeting / Board / Reminder")}
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        setCreateAnchorEl(null);
                        onQuickCreateClubEvent(currentDate);
                    }}
                    sx={{ py: 1.5, fontWeight: 700, gap: 1.2 }}
                >
                    <EventIcon color="secondary" />
                    {t("cal_create_club_event", "Club Event (with RSVP & Duty Shifts)")}
                </MenuItem>
            </Menu>

            {/* ================= MAIN BODY: SIDEBAR + CALENDAR CANVAS ================= */}
            <Box sx={{ display: "flex", minHeight: 580 }}>
                {/* Desktop Sidebar */}
                {!isMobile && sidebarOpen && (
                    <Box sx={{ borderRight: 1, borderColor: "divider", flexShrink: 0 }}>
                        {sidebarContent}
                    </Box>
                )}

                {/* Mobile Filter Drawer */}
                {isMobile && (
                    <Drawer
                        anchor="left"
                        open={sidebarOpen}
                        onClose={() => setSidebarOpen(false)}
                    >
                        {sidebarContent}
                    </Drawer>
                )}

                {/* Calendar Canvas */}
                <Box sx={{ flex: 1, minWidth: 0, position: "relative" }}>
                    {loading && (
                        <Box
                            sx={{
                                position: "absolute",
                                top: 12,
                                right: 16,
                                zIndex: 20,
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                                bgcolor: "background.paper",
                                px: 1.5,
                                py: 0.5,
                                borderRadius: 4,
                                boxShadow: 2,
                            }}
                        >
                            <CircularProgress size={18} />
                            <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                Syncing...
                            </Typography>
                        </Box>
                    )}

                    {/* -------- VIEW 1: MONTH VIEW -------- */}
                    {viewMode === "month" && (
                        <Box>
                            {/* Weekday Header */}
                            <Box
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                                    borderBottom: 1,
                                    borderColor: "divider",
                                    bgcolor: "background.default",
                                }}
                            >
                                {weekdayHeaders.map((wd, idx) => (
                                    <Box key={idx} sx={{ py: 1, textAlign: "center" }}>
                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 900 }}>
                                            {wd.toUpperCase()}
                                        </Typography>
                                    </Box>
                                ))}
                            </Box>

                            {/* 6x7 Month Cells */}
                            <Box
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                                }}
                            >
                                {monthGridDays.map((day, idx) => {
                                    const inMonth = day.getMonth() === currentDate.getMonth();
                                    const isToday = isSameCalendarDay(day, nowTick);
                                    const dayItems = itemsByDayKey[formatDateKey(day)] || [];
                                    const visibleItems = dayItems.slice(0, 3);
                                    const hiddenCount = dayItems.length - visibleItems.length;

                                    return (
                                        <Box
                                            key={idx}
                                            onClick={() => onQuickCreateMeeting(day, false)}
                                            onDragOver={(e) => {
                                                if (draggedItem?.can_move) e.preventDefault();
                                            }}
                                            onDrop={() => handleDropOnDay(day)}
                                            sx={{
                                                minHeight: { xs: 82, sm: 112 },
                                                p: 0.6,
                                                borderRight: (idx + 1) % 7 !== 0 ? 1 : 0,
                                                borderBottom: idx < 35 ? 1 : 0,
                                                borderColor: "divider",
                                                bgcolor: inMonth ? "background.paper" : "action.hover",
                                                cursor: "pointer",
                                                overflow: "hidden",
                                                "&:hover": { bgcolor: "action.hover" },
                                            }}
                                        >
                                            <Box sx={{ display: "flex", justifyContent: "center", mb: 0.4 }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        width: 26,
                                                        height: 26,
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        borderRadius: "50%",
                                                        bgcolor: isToday ? "primary.main" : "transparent",
                                                        color: isToday
                                                            ? "primary.contrastText"
                                                            : inMonth
                                                                ? "text.primary"
                                                                : "text.disabled",
                                                        fontWeight: isToday ? 900 : 700,
                                                    }}
                                                >
                                                    {day.getDate()}
                                                </Typography>
                                            </Box>

                                            <Stack spacing={0.35}>
                                                {visibleItems.map((it) => {
                                                    const s = parseUtcDate(it.start_time);
                                                    const timePrefix =
                                                        it.all_day || isMobile
                                                            ? ""
                                                            : `${s.toLocaleTimeString(appLocale, { hour: "2-digit", minute: "2-digit" })} `;
                                                    return (
                                                        <Box
                                                            key={it.id}
                                                            draggable={it.can_move}
                                                            onDragStart={(e) => {
                                                                e.stopPropagation();
                                                                if (it.can_move) setDraggedItem(it);
                                                            }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onSelectItem(it);
                                                            }}
                                                            sx={{
                                                                px: 0.6,
                                                                py: 0.25,
                                                                borderRadius: 1,
                                                                bgcolor: it.color_hex,
                                                                color: getContrastTextColor(it.color_hex),
                                                                fontSize: "0.72rem",
                                                                fontWeight: 700,
                                                                whiteSpace: "nowrap",
                                                                overflow: "hidden",
                                                                textOverflow: "ellipsis",
                                                                cursor: it.can_move ? "grab" : "pointer",
                                                                opacity: it.status === "CANCELLED" ? 0.55 : 1,
                                                                textDecoration: it.status === "CANCELLED" ? "line-through" : "none",
                                                                border: it.source_type === "PROPOSAL" ? "1px dashed rgba(255,255,255,0.8)" : "none",
                                                                "&:hover": { filter: "brightness(1.08)" },
                                                            }}
                                                        >
                                                            {timePrefix}
                                                            {it.title}
                                                        </Box>
                                                    );
                                                })}

                                                {hiddenCount > 0 && (
                                                    <Typography
                                                        variant="caption"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setOverflowDay({ date: day, items: dayItems });
                                                        }}
                                                        sx={{
                                                            px: 0.6,
                                                            fontWeight: 800,
                                                            color: "primary.main",
                                                            fontSize: "0.72rem",
                                                            "&:hover": { textDecoration: "underline" },
                                                        }}
                                                    >
                                                        +{hiddenCount} {t("cal_more_items", "more")}
                                                    </Typography>
                                                )}
                                            </Stack>
                                        </Box>
                                    );
                                })}
                            </Box>
                        </Box>
                    )}

                    {/* -------- VIEW 2: WEEK VIEW -------- */}
                    {viewMode === "week" && renderTimeGrid(weekDays)}

                    {/* -------- VIEW 3: DAY VIEW -------- */}
                    {viewMode === "day" && renderTimeGrid([currentDate])}

                    {/* -------- VIEW 4: SCHEDULE / AGENDA VIEW -------- */}
                    {viewMode === "schedule" && (
                        <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>
                            {agendaGroups.length === 0 ? (
                                <Box sx={{ py: 8, textAlign: "center" }}>
                                    <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 700 }}>
                                        {t("no_events_found", "No events or planned meetings in this period.")}
                                    </Typography>
                                </Box>
                            ) : (
                                <Stack spacing={2}>
                                    {agendaGroups.map((group) => {
                                        const isToday = isSameCalendarDay(group.date, nowTick);
                                        return (
                                            <Box
                                                key={formatDateKey(group.date)}
                                                sx={{
                                                    display: "flex",
                                                    flexDirection: { xs: "column", sm: "row" },
                                                    gap: { xs: 1, sm: 2.5 },
                                                    pb: 2,
                                                    borderBottom: 1,
                                                    borderColor: "divider",
                                                }}
                                            >
                                                {/* Date Column */}
                                                <Box sx={{ width: { xs: "100%", sm: 130 }, flexShrink: 0, display: "flex", alignItems: "center", gap: 1 }}>
                                                    <Box
                                                        sx={{
                                                            width: 42,
                                                            height: 42,
                                                            borderRadius: "50%",
                                                            display: "flex",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                            bgcolor: isToday ? "primary.main" : "background.default",
                                                            color: isToday ? "primary.contrastText" : "text.primary",
                                                            fontWeight: 900,
                                                            fontSize: "1.1rem",
                                                        }}
                                                    >
                                                        {group.date.getDate()}
                                                    </Box>
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 800, display: "block" }}>
                                                            {group.date.toLocaleDateString(appLocale, { month: "short", year: "numeric" }).toUpperCase()}
                                                        </Typography>
                                                        <Typography variant="body2" sx={{ fontWeight: 800, color: isToday ? "primary.main" : "text.primary" }}>
                                                            {isToday
                                                                ? t("cal_today_btn", "Today")
                                                                : capitalizeFirst(group.date.toLocaleDateString(appLocale, { weekday: "short" }))}
                                                        </Typography>
                                                    </Box>
                                                </Box>

                                                {/* Events List for Date */}
                                                <Stack spacing={1.2} sx={{ flex: 1, minWidth: 0 }}>
                                                    {group.items.map((it) => {
                                                        const s = parseUtcDate(it.start_time);
                                                        const e = it.end_time ? parseUtcDate(it.end_time) : null;
                                                        return (
                                                            <Paper
                                                                key={it.id}
                                                                elevation={1}
                                                                onClick={() => onSelectItem(it)}
                                                                sx={{
                                                                    p: 1.5,
                                                                    borderRadius: 2.5,
                                                                    borderLeft: "6px solid",
                                                                    borderLeftColor: it.color_hex,
                                                                    cursor: "pointer",
                                                                    "&:hover": { boxShadow: 3, bgcolor: "action.hover" },
                                                                }}
                                                            >
                                                                <Stack
                                                                    direction={{ xs: "column", sm: "row" }}
                                                                    spacing={1}
                                                                    sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
                                                                >
                                                                    <Box sx={{ minWidth: 0 }}>
                                                                        <Stack direction="row" spacing={0.8} sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.4 }}>
                                                                            <Typography variant="subtitle1" sx={{ fontWeight: 800, wordBreak: "break-word" }}>
                                                                                {it.title}
                                                                            </Typography>
                                                                            {it.is_recurring_instance && (
                                                                                <RepeatIcon fontSize="small" color="action" />
                                                                            )}
                                                                            {it.my_rsvp && (
                                                                                <Chip
                                                                                    label={it.my_rsvp}
                                                                                    size="small"
                                                                                    color={
                                                                                        it.my_rsvp === "GOING"
                                                                                            ? "success"
                                                                                            : it.my_rsvp === "MAYBE"
                                                                                                ? "warning"
                                                                                                : "error"
                                                                                    }
                                                                                    sx={{ fontWeight: 800, height: 22 }}
                                                                                />
                                                                            )}
                                                                        </Stack>
                                                                        <Stack direction="row" spacing={2} sx={{ color: "text.secondary", flexWrap: "wrap", gap: 1 }}>
                                                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                                                <AccessTimeIcon sx={{ fontSize: 16 }} />
                                                                                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                                                                    {it.all_day
                                                                                        ? t("calendar_all_day", "All-day event")
                                                                                        : `${s.toLocaleTimeString(appLocale, { hour: "2-digit", minute: "2-digit" })}${e
                                                                                            ? ` – ${e.toLocaleTimeString(appLocale, {
                                                                                                hour: "2-digit",
                                                                                                minute: "2-digit",
                                                                                            })}`
                                                                                            : ""
                                                                                        }`}
                                                                                </Typography>
                                                                            </Box>
                                                                            {it.location && (
                                                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                                                                    <LocationOnIcon sx={{ fontSize: 16 }} />
                                                                                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                                                                        {it.location}
                                                                                    </Typography>
                                                                                </Box>
                                                                            )}
                                                                        </Stack>
                                                                    </Box>

                                                                    <Chip
                                                                        label={it.category.replace(/_/g, " ")}
                                                                        size="small"
                                                                        sx={{
                                                                            bgcolor: it.color_hex,
                                                                            color: getContrastTextColor(it.color_hex),
                                                                            fontWeight: 800,
                                                                            alignSelf: { xs: "flex-start", sm: "center" },
                                                                        }}
                                                                    />
                                                                </Stack>
                                                            </Paper>
                                                        );
                                                    })}
                                                </Stack>
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            )}
                        </Box>
                    )}
                </Box>
            </Box>

            {/* Month Cell Overflow "+N more" Modal */}
            <Dialog
                open={Boolean(overflowDay)}
                onClose={() => setOverflowDay(null)}
                maxWidth="xs"
                fullWidth
                sx={{ "& .MuiDialog-paper": { m: 2, borderRadius: 3 } }}
            >
                <DialogTitle sx={{ fontWeight: 800 }}>
                    {overflowDay
                        ? capitalizeFirst(
                            overflowDay.date.toLocaleDateString(appLocale, {
                                weekday: "long",
                                month: "long",
                                day: "numeric",
                            })
                        )
                        : ""}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={1}>
                        {overflowDay?.items.map((it) => (
                            <Box
                                key={it.id}
                                onClick={() => {
                                    setOverflowDay(null);
                                    onSelectItem(it);
                                }}
                                sx={{
                                    p: 1.2,
                                    borderRadius: 2,
                                    bgcolor: it.color_hex,
                                    color: getContrastTextColor(it.color_hex),
                                    fontWeight: 800,
                                    cursor: "pointer",
                                }}
                            >
                                {it.title}
                            </Box>
                        ))}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOverflowDay(null)} fullWidth variant="contained">
                        {t("close_btn", "Close")}
                    </Button>
                </DialogActions>
            </Dialog>
        </Paper>
    );
};