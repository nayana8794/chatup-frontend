// chatup/frontend/src/components/PilotInquiriesView.tsx
import React, { useState, useEffect, useCallback } from "react";
import {
    Container,
    Box,
    Typography,
    Button,
    Card,
    CardContent,
    Chip,
    TextField,
    Alert,
    CircularProgress,
    Stack,
    InputAdornment,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Paper,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SearchIcon from "@mui/icons-material/Search";
import DeleteIcon from "@mui/icons-material/Delete";
import MarkEmailUnreadIcon from "@mui/icons-material/MarkEmailUnread";
import EmailIcon from "@mui/icons-material/Email";
import PhoneIcon from "@mui/icons-material/Phone";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import { useTranslation } from "react-i18next";
import { useRealtime } from "../context/useRealtime";
import apiClient from "../api/client";

export interface PilotInquiryItem {
    id: string;
    org_name: string;
    country_district?: string | null;
    contact_name: string;
    contact_email: string;
    contact_phone?: string | null;
    estimated_members: number;
    selected_plan?: string | null;
    status: "NEW" | "CONTACTED" | "CONVERTED" | "ARCHIVED";
    notes?: string | null;
    created_at: string;
    updated_at: string;
}

const parseUtcDate = (dateStr?: string | null): Date => {
    if (!dateStr) return new Date();
    if (dateStr.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(dateStr)) {
        return new Date(dateStr);
    }
    return new Date(dateStr + "Z");
};

export const PilotInquiriesView: React.FC<{
    onBack: () => void;
    onOnboardInquiry: (inquiry: PilotInquiryItem) => void;
}> = ({ onBack, onOnboardInquiry }) => {
    const { t } = useTranslation();
    const { lastEvent } = useRealtime();

    const [inquiries, setInquiries] = useState<PilotInquiryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>("ALL");
    const [searchText, setSearchText] = useState("");

    const fetchInquiries = useCallback(async () => {
        try {
            setLoading(true);
            setErrorMsg(null);
            const res = await apiClient.get<PilotInquiryItem[]>("/admin/pilot-inquiries");
            setInquiries(Array.isArray(res.data) ? res.data : []);
        } catch (err: any) {
            setErrorMsg(err.response?.data?.detail || "Failed to load pilot inquiries");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchInquiries();
    }, [fetchInquiries]);

    useEffect(() => {
        if (
            lastEvent?.type === "PILOT_INQUIRY_CREATED" ||
            lastEvent?.type === "PLATFORM_UPDATE"
        ) {
            fetchInquiries();
        }
    }, [lastEvent, fetchInquiries]);

    const handleUpdateStatus = async (
        inquiryId: string,
        nextStatus: PilotInquiryItem["status"]
    ) => {
        try {
            await apiClient.patch(`/admin/pilot-inquiries/${inquiryId}`, { status: nextStatus });
            fetchInquiries();
        } catch (err: any) {
            alert(err.response?.data?.detail || "Failed to update inquiry status");
        }
    };

    const handleDelete = async (inquiryId: string) => {
        if (!window.confirm(t("admin_confirm_delete_inquiry", "Delete this pilot inquiry permanently?"))) {
            return;
        }
        try {
            await apiClient.delete(`/admin/pilot-inquiries/${inquiryId}`);
            fetchInquiries();
        } catch (err: any) {
            alert(err.response?.data?.detail || "Failed to delete inquiry");
        }
    };

    const newCount = inquiries.filter((i) => i.status === "NEW").length;
    const contactedCount = inquiries.filter((i) => i.status === "CONTACTED").length;
    const convertedCount = inquiries.filter((i) => i.status === "CONVERTED").length;

    const filteredInquiries = inquiries.filter((inq) => {
        if (statusFilter !== "ALL" && inq.status !== statusFilter) return false;
        const q = searchText.trim().toLowerCase();
        if (!q) return true;
        return (
            inq.org_name.toLowerCase().includes(q) ||
            inq.contact_name.toLowerCase().includes(q) ||
            inq.contact_email.toLowerCase().includes(q) ||
            (inq.country_district || "").toLowerCase().includes(q)
        );
    });

    const getStatusColor = (st: PilotInquiryItem["status"]) => {
        switch (st) {
            case "NEW":
                return "#F2A900";
            case "CONTACTED":
                return "#1976D2";
            case "CONVERTED":
                return "#2E7D32";
            default:
                return "#64748B";
        }
    };

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 }, px: { xs: 2, sm: 3 } }}>
            {/* Top Bar */}
            <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{
                    justifyContent: "space-between",
                    alignItems: { xs: "stretch", sm: "center" },
                    mb: 3.5,
                }}
            >
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={onBack}
                    variant="outlined"
                    sx={{
                        fontWeight: 800,
                        minHeight: 48,
                        borderRadius: 3,
                        px: 2.5,
                        borderColor: "rgba(0, 47, 108, 0.3)",
                    }}
                >
                    {t("back_to_dashboard", "Back to Dashboard")}
                </Button>

                <Box sx={{ textAlign: { xs: "center", sm: "right" } }}>
                    <Typography variant="h5" sx={{ fontWeight: 900, color: "primary.main" }}>
                        📩 {t("tab_pilot_inquiries", "Pilot Inquiries")}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>
                        {t("admin_pilot_inbox_subtitle", "Incoming Free Pilot Requests from chatup.fi")}
                    </Typography>
                </Box>
            </Stack>

            {/* KPI Summary Row */}
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" },
                    gap: 2,
                    mb: 3,
                }}
            >
                <Card elevation={2} sx={{ borderRadius: 3.5, p: 2, borderLeft: "5px solid #002F6C" }}>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 800, textTransform: "uppercase" }}>
                        {t("status_all", "Total")}
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 900, color: "#002F6C", mt: 0.5 }}>
                        {inquiries.length}
                    </Typography>
                </Card>
                <Card elevation={2} sx={{ borderRadius: 3.5, p: 2, borderLeft: "5px solid #F2A900" }}>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 800, textTransform: "uppercase" }}>
                        {t("status_new", "New")}
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 900, color: "#b78103", mt: 0.5 }}>
                        {newCount}
                    </Typography>
                </Card>
                <Card elevation={2} sx={{ borderRadius: 3.5, p: 2, borderLeft: "5px solid #1976D2" }}>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 800, textTransform: "uppercase" }}>
                        Contacted
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 900, color: "#1976D2", mt: 0.5 }}>
                        {contactedCount}
                    </Typography>
                </Card>
                <Card elevation={2} sx={{ borderRadius: 3.5, p: 2, borderLeft: "5px solid #2E7D32" }}>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 800, textTransform: "uppercase" }}>
                        Converted
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 900, color: "#2E7D32", mt: 0.5 }}>
                        {convertedCount}
                    </Typography>
                </Card>
            </Box>

            {/* Filter Strip */}
            <Card elevation={1} sx={{ p: 2.5, borderRadius: 3.5, mb: 3 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}>
                    <TextField
                        fullWidth
                        placeholder={t("admin_search_inquiries", "Search by club, contact person, email, or district...")}
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon color="action" />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />

                    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
                        {(["ALL", "NEW", "CONTACTED", "CONVERTED", "ARCHIVED"] as const).map((st) => {
                            const isActive = statusFilter === st;
                            const color = getStatusColor(st === "ALL" ? "NEW" : st); // Use standard color logic

                            return (
                                <Chip
                                    key={st}
                                    label={st === "ALL" ? t("status_all", "All Clubs") : st}
                                    onClick={() => setStatusFilter(st)}
                                    variant={isActive ? "filled" : "outlined"}
                                    sx={{
                                        fontWeight: 900,
                                        fontSize: "0.85rem",
                                        px: 1.5,
                                        py: 2.2,
                                        borderRadius: 2.5,
                                        cursor: "pointer",
                                        transition: "all 0.25s ease",
                                        borderWidth: "2px !important",
                                        bgcolor: isActive ? color : "transparent",
                                        color: isActive ? "white" : "text.secondary",
                                        borderColor: color,
                                        boxShadow: isActive ? `0 4px 12px ${color}66` : "none",
                                        "&:hover": {
                                            bgcolor: isActive ? color : `${color}15`,
                                            transform: "translateY(-2px)",
                                        },
                                    }}
                                />
                            );
                        })}
                    </Stack>
                </Stack>
            </Card>

            {errorMsg && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
                    {errorMsg}
                </Alert>
            )}

            {loading ? (
                <Box sx={{ display: "flex", justifyContent: "center", p: 6 }}>
                    <CircularProgress size={48} />
                </Box>
            ) : filteredInquiries.length === 0 ? (
                <Card elevation={2} sx={{ p: 5, borderRadius: 4, textAlign: "center" }}>
                    <MarkEmailUnreadIcon sx={{ fontSize: 56, color: "text.secondary", mb: 1.5 }} />
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {t("admin_no_inquiries_title", "No Pilot Inquiries Found")}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        {t("admin_no_inquiries_desc", "Incoming free pilot requests from chatup.fi will appear here automatically.")}
                    </Typography>
                </Card>
            ) : (
                <Stack spacing={2.5}>
                    {filteredInquiries.map((inq) => {
                        const createdDate = parseUtcDate(inq.created_at);
                        return (
                            <Card
                                key={inq.id}
                                elevation={3}
                                sx={{
                                    borderRadius: 3.5,
                                    borderLeft: "6px solid",
                                    borderLeftColor: getStatusColor(inq.status),
                                }}
                            >
                                <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                                    <Box
                                        sx={{
                                            display: "flex",
                                            flexDirection: { xs: "column", md: "row" },
                                            justifyContent: "space-between",
                                            alignItems: { xs: "flex-start", md: "center" },
                                            gap: 1.5,
                                            mb: 2,
                                        }}
                                    >
                                        <Box>
                                            <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", gap: 0.8, mb: 0.5 }}>
                                                <Typography variant="h6" sx={{ fontWeight: 900, color: "primary.main" }}>
                                                    🚀 {inq.org_name}
                                                </Typography>
                                                <Chip
                                                    label={inq.status}
                                                    size="small"
                                                    sx={{
                                                        bgcolor: getStatusColor(inq.status),
                                                        color: inq.status === "NEW" ? "#002F6C" : "#FFFFFF",
                                                        fontWeight: 900,
                                                    }}
                                                />
                                                {inq.selected_plan && (
                                                    <Chip
                                                        label={inq.selected_plan}
                                                        size="small"
                                                        variant="outlined"
                                                        color="primary"
                                                        sx={{ fontWeight: 800 }}
                                                    />
                                                )}
                                            </Stack>
                                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                                {createdDate.toLocaleDateString()} • {createdDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                {inq.country_district && ` • ${inq.country_district}`}
                                                {` • ~${inq.estimated_members} ${t("members_count_label", "Members")}`}
                                            </Typography>
                                        </Box>

                                        <FormControl size="small" sx={{ minWidth: { xs: "100%", md: 165 } }}>
                                            <InputLabel>{t("col_status", "Status")}</InputLabel>
                                            <Select
                                                value={inq.status}
                                                label={t("col_status", "Status")}
                                                onChange={(e) =>
                                                    handleUpdateStatus(
                                                        inq.id,
                                                        e.target.value as PilotInquiryItem["status"]
                                                    )
                                                }
                                                sx={{ fontWeight: 800 }}
                                            >
                                                <MenuItem value="NEW">NEW</MenuItem>
                                                <MenuItem value="CONTACTED">CONTACTED</MenuItem>
                                                <MenuItem value="CONVERTED">CONVERTED</MenuItem>
                                                <MenuItem value="ARCHIVED">ARCHIVED</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Box>

                                    <Paper elevation={0} sx={{ p: 2, bgcolor: "action.hover", borderRadius: 2.5, mb: 2 }}>
                                        <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 1, sm: 3 }} sx={{ flexWrap: "wrap" }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                👤 {inq.contact_name}
                                            </Typography>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                                                <EmailIcon fontSize="small" color="primary" />
                                                <Typography
                                                    component="a"
                                                    href={`mailto:${inq.contact_email}`}
                                                    variant="body2"
                                                    sx={{ fontWeight: 700, color: "primary.main", textDecoration: "none" }}
                                                >
                                                    {inq.contact_email}
                                                </Typography>
                                            </Box>
                                            {inq.contact_phone && (
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                                                    <PhoneIcon fontSize="small" color="success" />
                                                    <Typography
                                                        component="a"
                                                        href={`tel:${inq.contact_phone}`}
                                                        variant="body2"
                                                        sx={{ fontWeight: 700, color: "text.primary", textDecoration: "none" }}
                                                    >
                                                        {inq.contact_phone}
                                                    </Typography>
                                                </Box>
                                            )}
                                        </Stack>
                                    </Paper>

                                    <Stack direction="row" spacing={1.5} sx={{ justifyContent: "flex-end", flexWrap: "wrap", gap: 1 }}>
                                        <Button
                                            variant="outlined"
                                            color="error"
                                            size="small"
                                            startIcon={<DeleteIcon />}
                                            onClick={() => handleDelete(inq.id)}
                                            sx={{ fontWeight: 700, borderRadius: 2.5, minHeight: 40 }}
                                        >
                                            {t("delete_btn", "Delete")}
                                        </Button>
                                        <Button
                                            variant="contained"
                                            size="small"
                                            startIcon={<RocketLaunchIcon />}
                                            onClick={() => onOnboardInquiry(inq)}
                                            sx={{
                                                bgcolor: "#002F6C",
                                                fontWeight: 900,
                                                borderRadius: 2.5,
                                                minHeight: 40,
                                                px: 2.5,
                                            }}
                                        >
                                            {t("admin_onboard_from_inquiry", "Onboard This Club")}
                                        </Button>
                                    </Stack>
                                </CardContent>
                            </Card>
                        );
                    })}
                </Stack>
            )}
        </Container>
    );
};