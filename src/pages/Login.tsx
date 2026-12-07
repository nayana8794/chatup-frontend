// chatup/frontend/src/pages/Login.tsx
import React, { useState } from "react";
import {
    Container,
    Box,
    Typography,
    TextField,
    Button,
    Paper,
    Alert,
    MenuItem,
    Select,
    IconButton,
    Tooltip,
} from "@mui/material";
import { ChatUpLogo, ChatUpTitle } from "../components/ChatUpLogo";
import { PrivacyPolicy } from "./PrivacyPolicy";
import { TermsOfService } from "./TermsOfService";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import LanguageIcon from "@mui/icons-material/Language";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme/ThemeContext";
import { useAuth } from "../context/AuthContext";
import apiClient from "../api/client";

export const Login: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
    const { t, i18n } = useTranslation();
    const { mode, toggleColorMode } = useAppTheme();
    const { login } = useAuth();

    const [view, setView] = useState<"login" | "privacy" | "terms">("login");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const activeLang = i18n.language.startsWith("fi")
        ? "fi"
        : i18n.language.startsWith("sv")
            ? "sv"
            : i18n.language.startsWith("de")
                ? "de"
                : "en";

    const handleLanguageChange = (lang: string) => {
        i18n.changeLanguage(lang);
        localStorage.setItem("chatup_lang", lang);
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const response = await apiClient.post("/auth/login", {
                email,
                password,
            });

            login(response.data);

            if (response.data.language) {
                i18n.changeLanguage(response.data.language);
            }
        } catch (err: any) {
            setError(err.response?.data?.detail || t("login_failed"));
        } finally {
            setLoading(false);
        }
    };

    if (view === "privacy") {
        return <PrivacyPolicy onBack={() => setView("login")} />;
    }

    if (view === "terms") {
        return <TermsOfService onBack={() => setView("login")} />;
    }

    return (
        <Container maxWidth="sm" sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", py: 4 }}>
            <Paper elevation={4} sx={{ p: { xs: 3, sm: 4 }, width: "100%", borderRadius: 4 }}>
                {/* Top Bar: Back to Website, Language Switcher & Night Mode */}
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3, flexWrap: "wrap", gap: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        {onBack && (
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<ArrowBackIcon />}
                                onClick={onBack}
                                sx={{ fontWeight: 800, borderRadius: 2, minHeight: 38, px: 1.5 }}
                            >
                                {t("web_back_home", "Website")}
                            </Button>
                        )}
                        <LanguageIcon color="primary" />
                        <Select
                            size="small"
                            value={activeLang}
                            onChange={(e) => handleLanguageChange(e.target.value)}
                            sx={{ fontWeight: "bold" }}
                        >
                            <MenuItem value="en">English (EN)</MenuItem>
                            <MenuItem value="fi">Suomi (FI)</MenuItem>
                            <MenuItem value="sv">Svenska (SV)</MenuItem>
                            <MenuItem value="de">Deutsch (DE)</MenuItem>
                        </Select>
                    </Box>

                    <Tooltip title={mode === "dark" ? t("light_mode") : t("dark_mode")}>
                        <IconButton onClick={toggleColorMode} color="inherit">
                            {mode === "dark" ? <Brightness7Icon /> : <Brightness4Icon />}
                        </IconButton>
                    </Tooltip>
                </Box>

                {/* Branding Title */}
                <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5, mb: 2, textAlign: "center" }}>
                    <ChatUpLogo size={84} />
                    <Typography variant="h4" color="primary" sx={{ fontWeight: 900 }}>
                        <ChatUpTitle />
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        {t("login_subtitle")}
                    </Typography>
                </Box>

                {error && (
                    <Alert severity="error" sx={{ mb: 3, fontSize: "1rem" }}>
                        {error}
                    </Alert>
                )}

                {/* Login Form */}
                <Box component="form" onSubmit={handleLogin}>
                    <TextField
                        fullWidth
                        required
                        id="email"
                        label={t("email_label")}
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        margin="normal"
                        placeholder="president@club.fi"
                    />

                    <TextField
                        fullWidth
                        required
                        id="password"
                        label={t("password_label")}
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        margin="normal"
                    />

                    <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        color="primary"
                        disabled={loading}
                        sx={{ mt: 3 }}
                    >
                        {loading ? t("signing_in") : t("sign_in_button")}
                    </Button>
                </Box>

                {/* Footer Legal & GDPR Links */}
                <Box sx={{ textAlign: "center", mt: 4 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.8 }}>
                        <Box
                            component="span"
                            onClick={() => setView("privacy")}
                            sx={{ cursor: "pointer", textDecoration: "underline", "&:hover": { color: "primary.main" } }}
                        >
                            {t("privacy_policy_link", "Privacy Policy")}
                        </Box>
                        {" • "}
                        <Box
                            component="span"
                            onClick={() => setView("terms")}
                            sx={{ cursor: "pointer", textDecoration: "underline", "&:hover": { color: "primary.main" } }}
                        >
                            {t("terms_of_service_link", "Terms of Service")}
                        </Box>
                        {" • "}
                        <Box component="span" sx={{ fontWeight: 800, color: "success.main" }}>
                            {t("gdpr_compliant_badge", "EU GDPR Compliant")}
                        </Box>
                    </Typography>
                    <Typography variant="caption" sx={{ display: "block", mt: 0.5, fontWeight: 700, color: "primary.main" }}>
                        {t("all_rights_reserved", "All rights reserved © 2027 chatup.fi")}
                    </Typography>
                </Box>
            </Paper>
        </Container>
    );
};