// chatup/frontend/src/components/MemberPickerBox.tsx
import React, { useState, useEffect, useMemo } from "react";
import {
    Box,
    Stack,
    Typography,
    TextField,
    Checkbox,
    Chip,
    Button,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Avatar,
    CircularProgress,
    IconButton,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import CheckBoxOutlineBlankIcon from "@mui/icons-material/CheckBoxOutlineBlank";
import CheckBoxIcon from "@mui/icons-material/CheckBox";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import apiClient from "../api/client";

export interface DirectoryMember {
    id: string;
    full_name: string;
    role: string;
}

interface MemberPickerBoxProps {
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    excludeSelf?: boolean;
    maxHeight?: number;
    title?: string;
    helperText?: string;
    membersOverride?: DirectoryMember[];
    darkSurface?: boolean;
}

export const MemberPickerBox: React.FC<MemberPickerBoxProps> = ({
    selectedIds,
    onChange,
    excludeSelf = true,
    maxHeight = 260,
    title,
    helperText,
    membersOverride,
    darkSurface = false,
}) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [members, setMembers] = useState<DirectoryMember[]>(membersOverride || []);
    const [loading, setLoading] = useState(!membersOverride);
    const [search, setSearch] = useState("");

    useEffect(() => {
        if (membersOverride) {
            setMembers(membersOverride);
            setLoading(false);
            return;
        }
        let cancelled = false;
        setLoading(true);
        apiClient
            .get<DirectoryMember[]>("/members/directory")
            .then((res) => {
                if (!cancelled && Array.isArray(res.data)) {
                    setMembers(res.data);
                }
            })
            .catch(() => {
                apiClient
                    .get<DirectoryMember[]>("/members")
                    .then((res) => {
                        if (!cancelled && Array.isArray(res.data)) {
                            setMembers(res.data);
                        }
                    })
                    .catch(() => { });
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [membersOverride]);

    const availableMembers = useMemo(() => {
        const myId = String(user?.user_id || "").toLowerCase();
        return members.filter((m) =>
            excludeSelf ? String(m.id).toLowerCase() !== myId : true
        );
    }, [members, excludeSelf, user?.user_id]);

    const filteredMembers = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return availableMembers;
        return availableMembers.filter(
            (m) =>
                m.full_name.toLowerCase().includes(q) ||
                m.role.toLowerCase().includes(q)
        );
    }, [availableMembers, search]);

    const normalizedSelected = useMemo(
        () => new Set(selectedIds.map((id) => id.toLowerCase())),
        [selectedIds]
    );

    const toggleMember = (id: string) => {
        const lower = id.toLowerCase();
        if (normalizedSelected.has(lower)) {
            onChange(selectedIds.filter((item) => item.toLowerCase() !== lower));
        } else {
            onChange([...selectedIds, id]);
        }
    };

    const handleSelectAll = () => {
        onChange(availableMembers.map((m) => m.id));
    };

    const handleClearAll = () => {
        onChange([]);
    };

    return (
        <Box
            sx={{
                p: 1.8,
                borderRadius: 3,
                bgcolor: darkSurface ? "rgba(255,255,255,0.05)" : "background.default",
                border: "1px solid",
                borderColor: darkSurface ? "rgba(255,255,255,0.16)" : "divider",
            }}
        >
            <Stack
                direction="row"
                sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, flexWrap: "wrap", gap: 1 }}
            >
                <Box>
                    <Typography
                        variant="subtitle2"
                        sx={{ fontWeight: 800, color: darkSurface ? "white" : "text.primary" }}
                    >
                        {title || t("call_select_members_label", "Select Members")}
                    </Typography>
                    {helperText && (
                        <Typography
                            variant="caption"
                            sx={{ color: darkSurface ? "rgba(255,255,255,0.65)" : "text.secondary", display: "block" }}
                        >
                            {helperText}
                        </Typography>
                    )}
                </Box>

                <Stack direction="row" spacing={0.8} sx={{ alignItems: "center" }}>
                    <Chip
                        label={`${selectedIds.length} ${t("call_selected_count", "Selected")}`}
                        size="small"
                        color={selectedIds.length > 0 ? "primary" : "default"}
                        sx={{ fontWeight: 800 }}
                    />
                    <Button
                        size="small"
                        onClick={handleSelectAll}
                        disabled={availableMembers.length === 0}
                        sx={{ fontWeight: 800, textTransform: "none", minWidth: "auto", px: 1 }}
                    >
                        {t("call_select_all", "All")}
                    </Button>
                    {selectedIds.length > 0 && (
                        <Button
                            size="small"
                            color="error"
                            onClick={handleClearAll}
                            sx={{ fontWeight: 800, textTransform: "none", minWidth: "auto", px: 1 }}
                        >
                            {t("call_clear_selection", "Clear")}
                        </Button>
                    )}
                </Stack>
            </Stack>

            <TextField
                fullWidth
                size="small"
                placeholder={t("call_search_members", "Search member by name or role...")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{
                    mb: 1.2,
                    "& .MuiInputBase-root": {
                        minHeight: 42,
                        bgcolor: darkSurface ? "rgba(255,255,255,0.08)" : "background.paper",
                        color: darkSurface ? "white" : "inherit",
                    },
                }}
                slotProps={{
                    input: {
                        startAdornment: (
                            <SearchIcon
                                fontSize="small"
                                sx={{ mr: 0.8, color: darkSurface ? "rgba(255,255,255,0.6)" : "text.secondary" }}
                            />
                        ),
                        endAdornment: search ? (
                            <IconButton size="small" onClick={() => setSearch("")}>
                                <CloseIcon fontSize="small" />
                            </IconButton>
                        ) : undefined,
                    },
                }}
            />

            {loading ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                    <CircularProgress size={26} />
                </Box>
            ) : filteredMembers.length === 0 ? (
                <Typography
                    variant="body2"
                    sx={{
                        py: 2,
                        textAlign: "center",
                        color: darkSurface ? "rgba(255,255,255,0.65)" : "text.secondary",
                    }}
                >
                    {t("call_no_members_match", "No members found.")}
                </Typography>
            ) : (
                <List dense disablePadding sx={{ maxHeight, overflowY: "auto" }}>
                    {filteredMembers.map((m) => {
                        const checked = normalizedSelected.has(m.id.toLowerCase());
                        return (
                            <ListItemButton
                                key={m.id}
                                onClick={() => toggleMember(m.id)}
                                sx={{
                                    borderRadius: 2,
                                    mb: 0.5,
                                    minHeight: 48,
                                    bgcolor: checked
                                        ? darkSurface
                                            ? "rgba(242, 169, 0, 0.16)"
                                            : "action.selected"
                                        : darkSurface
                                            ? "rgba(255,255,255,0.03)"
                                            : "background.paper",
                                    border: "1px solid",
                                    borderColor: checked
                                        ? darkSurface
                                            ? "#F2A900"
                                            : "primary.main"
                                        : "transparent",
                                }}
                            >
                                <ListItemIcon sx={{ minWidth: 38 }}>
                                    <Checkbox
                                        edge="start"
                                        checked={checked}
                                        tabIndex={-1}
                                        disableRipple
                                        icon={<CheckBoxOutlineBlankIcon sx={{ color: darkSurface ? "rgba(255,255,255,0.6)" : undefined }} />}
                                        checkedIcon={<CheckBoxIcon sx={{ color: darkSurface ? "#F2A900" : undefined }} />}
                                    />
                                </ListItemIcon>
                                <Avatar
                                    sx={{
                                        width: 32,
                                        height: 32,
                                        mr: 1.2,
                                        fontSize: "0.85rem",
                                        fontWeight: 800,
                                        bgcolor: "primary.main",
                                        color: "white",
                                    }}
                                >
                                    {m.full_name.charAt(0).toUpperCase()}
                                </Avatar>
                                <ListItemText
                                    primary={
                                        <Typography
                                            variant="body2"
                                            sx={{ fontWeight: 700, color: darkSurface ? "white" : "text.primary" }}
                                        >
                                            {m.full_name}
                                        </Typography>
                                    }
                                    secondary={
                                        <Typography
                                            variant="caption"
                                            sx={{ color: darkSurface ? "rgba(255,255,255,0.65)" : "text.secondary" }}
                                        >
                                            {m.role}
                                        </Typography>
                                    }
                                />
                            </ListItemButton>
                        );
                    })}
                </List>
            )}
        </Box>
    );
};