// chatup/frontend/src/utils/calendarUtils.ts

export type CalendarSourceType =
    | "EVENT"
    | "PLANNED_MEETING"
    | "PROPOSAL"
    | "MEETING_MINUTE";

export type CalendarEntryCategory =
    | "PLANNED_MEETING"
    | "BOARD_MEETING"
    | "COMMITTEE_MEETING"
    | "GENERAL_ASSEMBLY"
    | "TASK_DEADLINE"
    | "REMINDER"
    | "CLUB_HOLIDAY";

export type CalendarVisibility = "CLUB_ALL" | "BOARD_ONLY" | "PRIVATE";

export type RecurrenceRule =
    | "NONE"
    | "DAILY"
    | "WEEKLY"
    | "BIWEEKLY"
    | "MONTHLY"
    | "YEARLY";

export type CalendarEntryStatus = "CONFIRMED" | "TENTATIVE" | "CANCELLED";

export type CalendarViewMode = "month" | "week" | "day" | "schedule";

export interface DutyShiftItem {
    id: string;
    title: string;
    start_time: string;
    end_time: string;
    max_volunteers?: number | null;
    assigned_count?: number;
}

export interface CalendarUnifiedItem {
    id: string;
    source_id: string;
    source_type: CalendarSourceType;
    title: string;
    description?: string | null;
    category: string;
    start_time: string;
    end_time?: string | null;
    all_day: boolean;
    color_hex: string;
    location?: string | null;
    is_online: boolean;
    meeting_link?: string | null;
    use_builtin_video: boolean;
    video_room_id?: string | null;
    visibility: string;
    recurrence_rule: string;
    recurrence_until?: string | null;
    recurrence_count?: number | null;
    is_recurring_instance: boolean;
    organizer_name?: string | null;

    // Event-specific RSVP & Duty Shifts
    allows_guests: boolean;
    duty_shifts: DutyShiftItem[];
    going_count: number;
    maybe_count: number;
    declined_count: number;
    total_guests_count: number;
    my_rsvp?: "GOING" | "MAYBE" | "DECLINED" | null;
    my_guest_count: number;
    my_duty_shift_id?: string | null;

    // Proposal-specific
    endorsed_count: number;
    estimated_budget?: number | null;

    // Meeting Minute link
    linked_minute_id?: string | null;

    // Permissions
    can_edit: boolean;
    can_move: boolean;
    can_delete: boolean;

    // attendees
    reminders_minutes: number[];
    attendee_user_ids?: string[];
    status: string;
}

export interface CalendarColorOption {
    hex: string;
    label: string;
}

export const GOOGLE_CALENDAR_COLORS: CalendarColorOption[] = [
    { hex: "#002F6C", label: "Club Navy" },
    { hex: "#1E88E5", label: "Cobalt Blue" },
    { hex: "#2E7D32", label: "Forest Green" },
    { hex: "#C2185B", label: "Board Crimson" },
    { hex: "#E65100", label: "Tangerine" },
    { hex: "#7B1FA2", label: "Royal Violet" },
    { hex: "#00897B", label: "Nordic Teal" },
    { hex: "#F2A900", label: "Club Gold" },
];

export const parseUtcDate = (dateStr?: string | null): Date => {
    if (!dateStr) return new Date();
    if (dateStr.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(dateStr)) {
        return new Date(dateStr);
    }
    return new Date(dateStr + "Z");
};

export const toLocalDatetimeInput = (dateInput: Date | string): string => {
    const d = typeof dateInput === "string" ? parseUtcDate(dateInput) : dateInput;
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
};

export const toLocalDateInput = (dateInput: Date | string): string => {
    const d = typeof dateInput === "string" ? parseUtcDate(dateInput) : dateInput;
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};

export const getContrastTextColor = (hex?: string | null): string => {
    if (!hex) return "#FFFFFF";
    const clean = hex.replace("#", "");
    if (clean.length !== 6) return "#FFFFFF";
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.6 ? "#002F6C" : "#FFFFFF";
};

export const formatDateKey = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
};

export const isSameCalendarDay = (a: Date, b: Date): boolean =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

export const buildGoogleCalendarUrl = (item: CalendarUnifiedItem): string => {
    const start = parseUtcDate(item.start_time);
    const end = item.end_time
        ? parseUtcDate(item.end_time)
        : new Date(start.getTime() + (item.all_day ? 86400000 : 3600000));

    const formatGCal = (d: Date, allDay: boolean) => {
        if (allDay) {
            return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
                d.getDate()
            ).padStart(2, "0")}`;
        }
        return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    };

    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: item.title,
        dates: `${formatGCal(start, item.all_day)}/${formatGCal(end, item.all_day)}`,
        details: item.description || "",
        location: item.location || "",
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
};