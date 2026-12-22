// chatup/frontend/src/pages/LandingPage.tsx
import React, { useState, useEffect } from "react";
import {
    Container,
    Box,
    Typography,
    Button,
    Card,
    CardContent,
    Chip,
    Stack,
    Select,
    MenuItem,
    IconButton,
    Tooltip,
    Divider,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Switch,
    Paper,
    Alert,
    CircularProgress,
    BottomNavigation,
    BottomNavigationAction,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import { ChatUpLogo, ChatUpTitle, ChatUpVersionBadge, AnimatedHeroLogo } from "../components/ChatUpLogo";
import { Login } from "./Login";
import { PrivacyPolicy } from "./PrivacyPolicy";
import { TermsOfService } from "./TermsOfService";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import LoginIcon from "@mui/icons-material/Login";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import DescriptionIcon from "@mui/icons-material/Description";
import HowToVoteIcon from "@mui/icons-material/HowToVote";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import PaymentsIcon from "@mui/icons-material/Payments";
import TranslateIcon from "@mui/icons-material/Translate";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SecurityIcon from "@mui/icons-material/Security";
import PublicIcon from "@mui/icons-material/Public";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import VerifiedIcon from "@mui/icons-material/Verified";
import CloseIcon from "@mui/icons-material/Close";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import LocalOfferRoundedIcon from "@mui/icons-material/LocalOfferRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme/ThemeContext";
import apiClient from "../api/client";

interface PublicPricing {
    per_member_monthly_eur: number;
    per_member_yearly_eur: number;
    club_executive_monthly_eur: number;
    club_executive_yearly_eur: number;
    association_pro_monthly_eur: number;
    association_pro_yearly_eur: number;
    district_bundle_yearly_eur: number;
    one_time_setup_fee_eur: number;
    waive_setup_fee_on_yearly: boolean;
    default_trial_days: number;
}

export const LandingPage: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { mode, toggleColorMode } = useAppTheme();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const [pageView, setPageView] = useState<"landing" | "login" | "privacy" | "terms">(() =>
        window.location.pathname === "/login" ? "login" : "landing"
    );

    const [yearlyBilling, setYearlyBilling] = useState(true);
    const [openPilotModal, setOpenPilotModal] = useState(false);
    const [selectedPlanName, setSelectedPlanName] = useState("Club Executive Plan");
    const [pilotSubmitted, setPilotSubmitted] = useState(false);
    const [pilotSubmitting, setPilotSubmitting] = useState(false);
    const [pilotError, setPilotError] = useState<string | null>(null);
    const [bottomNavVal, setBottomNavVal] = useState(0);

    const [pricing, setPricing] = useState<PublicPricing>({
        per_member_monthly_eur: 0.86,
        per_member_yearly_eur: 8.60,
        club_executive_monthly_eur: 49.0,
        club_executive_yearly_eur: 490.0,
        association_pro_monthly_eur: 79.0,
        association_pro_yearly_eur: 790.0,
        district_bundle_yearly_eur: 320.0,
        one_time_setup_fee_eur: 0.0,
        waive_setup_fee_on_yearly: true,
        default_trial_days: 60,
    });

    useEffect(() => {
        apiClient
            .get<PublicPricing>("/admin/public-pricing")
            .then((res) => {
                if (res.data) setPricing(res.data);
            })
            .catch(() => { });
    }, []);

    const [orgName, setOrgName] = useState("");
    const [countryDistrict, setCountryDistrict] = useState("");
    const [contactName, setContactName] = useState("");
    const [contactEmail, setContactEmail] = useState("");
    const [contactPhone, setContactPhone] = useState("");
    const [memberCount, setMemberCount] = useState("45");

    const handleLanguageChange = (lang: string) => {
        i18n.changeLanguage(lang);
        localStorage.setItem("chatup_lang", lang);
    };

    const scrollToSection = (id: string) => {
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: "smooth" });
        }
    };

    const handleOpenPilot = (planLabel: string) => {
        setSelectedPlanName(planLabel);
        setPilotSubmitted(false);
        setPilotError(null);
        setOpenPilotModal(true);
    };

    const handlePilotSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setPilotSubmitting(true);
        setPilotError(null);

        try {
            await apiClient.post("/admin/pilot-inquiries", {
                org_name: orgName.trim(),
                country_district: countryDistrict.trim() || undefined,
                contact_name: contactName.trim(),
                contact_email: contactEmail.trim(),
                contact_phone: contactPhone.trim() || undefined,
                estimated_members: parseInt(memberCount, 10) || 45,
                selected_plan: selectedPlanName,
            });
            setPilotSubmitted(true);
            setOrgName("");
            setCountryDistrict("");
            setContactName("");
            setContactEmail("");
            setContactPhone("");
            setMemberCount("45");
        } catch (err: any) {
            setPilotError(
                err.response?.data?.detail ||
                t("web_pilot_error", "Could not submit your inquiry. Please verify your details and try again.")
            );
        } finally {
            setPilotSubmitting(false);
        }
    };

    if (pageView === "login") {
        return <Login onBack={() => setPageView("landing")} />;
    }

    if (pageView === "privacy") {
        return <PrivacyPolicy onBack={() => setPageView("landing")} />;
    }

    if (pageView === "terms") {
        return <TermsOfService onBack={() => setPageView("landing")} />;
    }

    const activeLang = i18n.language.startsWith("fi")
        ? "fi"
        : i18n.language.startsWith("sv")
            ? "sv"
            : i18n.language.startsWith("de")
                ? "de"
                : "en";

    const features = [
        {
            icon: <TranslateIcon sx={{ fontSize: 36, color: "#002F6C" }} />,
            badge: "EN • FI • SV • DE",
            title: t("web_feat_7_title", "Encrypted Chat & Instant Translation"),
            desc: t(
                "web_feat_7_desc",
                "Real-time club channels and 1-on-1 messaging with threaded quoted replies, emoji reactions, message editing, and 1-click live translation."
            ),
        },
        {
            icon: <VideoCallIcon sx={{ fontSize: 36, color: "#10B981" }} />,
            title: t("web_feat_5_title", "Built-In WebRTC Video Meetings"),
            desc: t(
                "web_feat_5_desc",
                "Eliminate costly external video subscriptions with integrated HD audio/video rooms, selected-member group calls, screen sharing, and host controls."
            ),
        },
        {
            icon: <CalendarMonthIcon sx={{ fontSize: 36, color: "#E65100" }} />,
            title: t("web_feat_8_title", "Smart Club Calendar & Duty Shifts"),
            desc: t(
                "web_feat_8_desc",
                "Month, Week, Day, and Schedule views uniting club events, recurring board meetings, volunteer duty shifts, proposals, and .ics calendar sync."
            ),
        },
        {
            icon: <QrCode2Icon sx={{ fontSize: 36, color: "#F2A900" }} />,
            title: t("web_feat_1_title", "Digital ID Card & QR Verification"),
            desc: t(
                "web_feat_1_desc",
                "Mobile-ready digital membership pass with HMAC-SHA256 cryptographic QR codes. Scan with any smartphone at conventions without login."
            ),
        },
        {
            icon: <AccountBalanceWalletIcon sx={{ fontSize: 36, color: "#10B981" }} />,
            title: t("web_feat_2_title", "General Ledger & Spreadsheet Studio"),
            desc: t(
                "web_feat_2_desc",
                "In-browser spreadsheet studio with auto-sum formulas, presidential approval locks, and multi-sheet .xlsx exports ready for statutory auditors."
            ),
        },
        {
            icon: <DescriptionIcon sx={{ fontSize: 36, color: "#3B82F6" }} />,
            title: t("web_feat_3_title", "Official Meeting Minutes (MOM)"),
            desc: t(
                "web_feat_3_desc",
                "Rich-text document editor with real-time 60s editing locks. Automatically stamps your club crest and statutory signatures onto official A4 letterheads."
            ),
        },
        {
            icon: <HowToVoteIcon sx={{ fontSize: 36, color: "#F59E0B" }} />,
            title: t("web_feat_4_title", "Cryptographic Secret Voting"),
            desc: t(
                "web_feat_4_desc",
                "100% zero-knowledge anonymous elections and board resolutions. Enforces one vote per member while keeping ballot choices strictly unlinked."
            ),
        },
        {
            icon: <PaymentsIcon sx={{ fontSize: 36, color: "#8B5CF6" }} />,
            title: t("web_feat_6_title", "SEPA Reference Dues & Social Wall"),
            desc: t(
                "web_feat_6_desc",
                "Automated Finnish Viitenumero & SEPA IBAN invoicing with 2-way treasurer verification, plus an encrypted club community feed."
            ),
        },
    ];

    const setupFeeLabel =
        pricing.one_time_setup_fee_eur > 0
            ? pricing.waive_setup_fee_on_yearly && yearlyBilling
                ? t("web_save_badge", "Save 17% + €0 Setup")
                : `+ €${pricing.one_time_setup_fee_eur.toFixed(0)} ${t("web_setup_suffix", "Setup")}`
            : t("web_save_badge_no_setup", "Save 17%");

    return (
        <Box
            id="hero-top"
            sx={{
                minHeight: "100vh",
                bgcolor: "background.default",
                overflowX: "hidden",
                pb: isMobile ? "calc(74px + env(safe-area-inset-bottom, 0px))" : 0,
            }}
        >
            {/* ================= FLOATING DESKTOP CAPSULE NAVIGATION DOCK ================= */}
            <Box
                sx={{
                    position: "fixed",
                    top: { xs: 12, sm: 20 },
                    left: 0,
                    right: 0,
                    zIndex: 1200,
                    display: "flex",
                    justifyContent: "center",
                    px: { xs: 1.5, sm: 2 },
                    pointerEvents: "none",
                }}
            >
                <Paper
                    elevation={12}
                    sx={{
                        pointerEvents: "auto",
                        width: "100%",
                        maxWidth: 1040,
                        borderRadius: 6,
                        px: { xs: 2, sm: 3 },
                        py: 1.2,
                        bgcolor: mode === "light" ? "rgba(0, 35, 82, 0.88)" : "rgba(15, 23, 42, 0.88)",
                        backdropFilter: "blur(20px)",
                        border: "1.5px solid rgba(242, 169, 0, 0.45)",
                        boxShadow: "0 14px 34px rgba(0, 18, 46, 0.45)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                    }}
                >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <ChatUpLogo size={32} />
                        <Typography variant="h6" sx={{ fontWeight: 900, color: "white", display: "flex", alignItems: "center" }}>
                            <ChatUpTitle color="white" />
                            <Box sx={{ display: { xs: "none", md: "inline-block" } }}>
                                <ChatUpVersionBadge version="v1.4.0" />
                            </Box>
                        </Typography>
                    </Box>

                    <Stack direction="row" spacing={1} sx={{ display: { xs: "none", md: "flex" }, alignItems: "center" }}>
                        <Button color="inherit" onClick={() => scrollToSection("features")} sx={{ color: "white", fontWeight: 700, px: 2, borderRadius: 2 }}>
                            {t("web_nav_features", "Features")}
                        </Button>
                        <Button color="inherit" onClick={() => scrollToSection("pricing")} sx={{ color: "white", fontWeight: 700, px: 2, borderRadius: 2 }}>
                            {t("web_nav_pricing", "Pricing")}
                        </Button>
                        <Button color="inherit" onClick={() => scrollToSection("security")} sx={{ color: "white", fontWeight: 700, px: 2, borderRadius: 2 }}>
                            {t("web_nav_security", "EU GDPR")}
                        </Button>
                    </Stack>

                    <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
                        <Select
                            size="small"
                            value={activeLang}
                            onChange={(e) => handleLanguageChange(e.target.value)}
                            sx={{
                                bgcolor: "rgba(255, 255, 255, 0.12)",
                                color: "white",
                                borderRadius: 2,
                                fontSize: "0.82rem",
                                fontWeight: 800,
                                "& .MuiSelect-select": { py: 0.4, px: 1 },
                                "& .MuiSvgIcon-root": { color: "white" },
                            }}
                        >
                            <MenuItem value="en">EN</MenuItem>
                            <MenuItem value="fi">FI</MenuItem>
                            <MenuItem value="sv">SV</MenuItem>
                            <MenuItem value="de">DE</MenuItem>
                        </Select>

                        <Tooltip title={mode === "dark" ? t("light_mode", "Day Mode") : t("dark_mode", "Night Mode")}>
                            <IconButton onClick={toggleColorMode} color="inherit" size="small" sx={{ color: "white" }}>
                                {mode === "dark" ? <Brightness7Icon fontSize="small" /> : <Brightness4Icon fontSize="small" />}
                            </IconButton>
                        </Tooltip>

                        <Button
                            variant="contained"
                            startIcon={<LoginIcon />}
                            onClick={() => setPageView("login")}
                            sx={{
                                bgcolor: "#F2A900",
                                color: "#002F6C",
                                fontWeight: 900,
                                borderRadius: 3,
                                px: { xs: 1.5, sm: 2.2 },
                                minHeight: 38,
                                fontSize: "0.88rem",
                                textTransform: "none",
                                boxShadow: "0 4px 14px rgba(242, 169, 0, 0.35)",
                                "&:hover": { bgcolor: "#d99800" },
                            }}
                        >
                            {t("sign_in_button", "Sign In")}
                        </Button>
                    </Stack>
                </Paper>
            </Box>

            {/* ================= NEXT-GEN HERO SECTION ================= */}
            <Box
                sx={{
                    position: "relative",
                    background: "linear-gradient(145deg, #00122e 0%, #002F6C 60%, #001a3d 100%)",
                    color: "white",
                    pt: { xs: 12, sm: 16, md: 18 },
                    pb: { xs: 8, md: 12 },
                    overflow: "hidden",
                }}
            >
                <Box
                    sx={{
                        position: "absolute",
                        top: -80,
                        right: -80,
                        width: 380,
                        height: 380,
                        borderRadius: "50%",
                        background: "radial-gradient(circle, rgba(242, 169, 0, 0.22) 0%, rgba(242, 169, 0, 0) 70%)",
                        animation: "floatOrb 8s ease-in-out infinite",
                        "@keyframes floatOrb": {
                            "0%, 100%": { transform: "translate(0px, 0px) scale(1)" },
                            "50%": { transform: "translate(-30px, 25px) scale(1.08)" },
                        },
                        pointerEvents: "none",
                    }}
                />

                <Container maxWidth="lg" sx={{ position: "relative", zIndex: 2 }}>
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", md: "1.15fr 0.85fr" },
                            gap: { xs: 5, md: 6 },
                            alignItems: "center",
                        }}
                    >
                        <Box>
                            <Box sx={{ mb: 3.5, display: "inline-block" }}>
                                <AnimatedHeroLogo size={105} showTitle={true} />
                            </Box>

                            <Box sx={{ display: "block" }}>
                                <Chip
                                    icon={<SecurityIcon sx={{ color: "#10B981 !important", fontSize: 18 }} />}
                                    label={t("web_hero_badge", "EU AWS Frankfurt • 100% GDPR Compliant • Global Civic-OS")}
                                    sx={{
                                        bgcolor: "rgba(255, 255, 255, 0.1)",
                                        color: "white",
                                        fontWeight: 800,
                                        mb: 2.5,
                                        border: "1px solid rgba(255, 255, 255, 0.2)",
                                        backdropFilter: "blur(8px)",
                                        maxWidth: "100%",
                                        height: "auto",
                                        py: 0.5,
                                        "& .MuiChip-label": { whiteSpace: "normal" },
                                    }}
                                />
                            </Box>

                            <Typography
                                variant="h2"
                                sx={{
                                    fontWeight: 900,
                                    fontSize: { xs: "2rem", sm: "2.8rem", md: "3.35rem" },
                                    lineHeight: 1.15,
                                    mb: 2.5,
                                    letterSpacing: "-0.02em",
                                }}
                            >
                                {t("web_hero_title_1", "The Digital Operating System for")}{" "}
                                <Box
                                    component="span"
                                    sx={{
                                        background: "linear-gradient(90deg, #F2A900 0%, #FFD54F 50%, #F2A900 100%)",
                                        backgroundSize: "200% auto",
                                        WebkitBackgroundClip: "text",
                                        WebkitTextFillColor: "transparent",
                                        animation: "shimmerText 4s linear infinite",
                                        "@keyframes shimmerText": {
                                            "0%": { backgroundPosition: "0% center" },
                                            "100%": { backgroundPosition: "200% center" },
                                        },
                                    }}
                                >
                                    {t("web_hero_title_2", "Modern Civic Associations")}
                                </Box>
                            </Typography>

                            <Typography
                                variant="h6"
                                sx={{
                                    color: "rgba(255, 255, 255, 0.85)",
                                    fontWeight: 500,
                                    lineHeight: 1.6,
                                    mb: 4,
                                    fontSize: { xs: "1rem", sm: "1.18rem" },
                                }}
                            >
                                {t(
                                    "web_hero_subtitle",
                                    "Unify treasury bookkeeping, SEPA Viitenumero dues, official meeting minutes, cryptographic secret voting, and HD video conferencing in one senior-friendly platform."
                                )}
                            </Typography>

                            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                                <Button
                                    variant="contained"
                                    size="large"
                                    startIcon={<RocketLaunchIcon />}
                                    onClick={() => handleOpenPilot(`${t("plan_exec_name", "Club Executive Plan")} (${pricing.default_trial_days}-Day Pilot)`)}
                                    sx={{
                                        bgcolor: "#F2A900",
                                        color: "#002F6C",
                                        fontWeight: 900,
                                        px: 3.5,
                                        py: 1.6,
                                        borderRadius: 3,
                                        fontSize: "1.05rem",
                                        boxShadow: "0 10px 28px rgba(242, 169, 0, 0.4)",
                                        transition: "transform 0.2s",
                                        "&:hover": { bgcolor: "#d99800", transform: "translateY(-2px)" },
                                    }}
                                >
                                    {t("web_cta_pilot_dynamic", { days: pricing.default_trial_days, defaultValue: `Start ${pricing.default_trial_days}-Day Free Pilot` })}
                                </Button>

                                <Button
                                    variant="outlined"
                                    size="large"
                                    endIcon={<ArrowForwardIcon />}
                                    onClick={() => setPageView("login")}
                                    sx={{
                                        borderColor: "rgba(255, 255, 255, 0.45)",
                                        color: "white",
                                        fontWeight: 800,
                                        px: 3.5,
                                        py: 1.6,
                                        borderRadius: 3,
                                        fontSize: "1.05rem",
                                        "&:hover": { borderColor: "white", bgcolor: "rgba(255, 255, 255, 0.08)" },
                                    }}
                                >
                                    {t("web_cta_portal", "Club Member Sign In")}
                                </Button>
                            </Stack>
                        </Box>

                        {/* Hero Right Mockup */}
                        <Box
                            sx={{
                                position: "relative",
                                animation: "floatHeroCard 6s ease-in-out infinite",
                                "@keyframes floatHeroCard": {
                                    "0%, 100%": { transform: "translateY(0px)" },
                                    "50%": { transform: "translateY(-12px)" },
                                },
                            }}
                        >
                            <Paper
                                elevation={16}
                                sx={{
                                    p: 3,
                                    borderRadius: 5,
                                    background: "linear-gradient(150deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 100%)",
                                    backdropFilter: "blur(24px)",
                                    border: "1.5px solid rgba(242, 169, 0, 0.5)",
                                    color: "white",
                                    boxShadow: "0 30px 60px rgba(0, 0, 0, 0.5)",
                                }}
                            >
                                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
                                        <ChatUpLogo size={38} />
                                        <Box>
                                            <Typography variant="caption" sx={{ color: "#F2A900", fontWeight: 900, letterSpacing: 1.5, display: "block" }}>
                                                {t("web_mockup_pass", "DIGITAL WALLET PASS")}
                                            </Typography>
                                            <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
                                                {t("web_mockup_club", "Helsinki Civic Association")}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <VerifiedIcon sx={{ color: "#10B981", fontSize: 28 }} />
                                </Box>

                                <Divider sx={{ borderColor: "rgba(255,255,255,0.15)", my: 2 }} />

                                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2.5 }}>
                                    <Box>
                                        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.65)" }}>
                                            {t("web_mockup_status", "MEMBER STATUS")}
                                        </Typography>
                                        <Typography variant="h6" sx={{ fontWeight: 900 }}>
                                            Mika Virtanen • {t("president_label", "President")}
                                        </Typography>
                                        <Chip
                                            label={t("web_mockup_paid", "DUES PAID • 2026")}
                                            size="small"
                                            sx={{ bgcolor: "#10B981", color: "white", fontWeight: 900, mt: 0.8, height: 22 }}
                                        />
                                    </Box>
                                    <Box sx={{ p: 1, bgcolor: "white", borderRadius: 2 }}>
                                        <QrCode2Icon sx={{ fontSize: 56, color: "#002F6C" }} />
                                    </Box>
                                </Box>

                                <Box
                                    sx={{
                                        p: 1.5,
                                        borderRadius: 3,
                                        bgcolor: "rgba(16, 185, 129, 0.16)",
                                        border: "1px solid #10B981",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                    }}
                                >
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                        <Box
                                            sx={{
                                                width: 10,
                                                height: 10,
                                                borderRadius: "50%",
                                                bgcolor: "#10B981",
                                                animation: "pingDot 1.8s infinite",
                                                "@keyframes pingDot": {
                                                    "0%": { boxShadow: "0 0 0 0 rgba(16, 185, 129, 0.8)" },
                                                    "70%": { boxShadow: "0 0 0 8px rgba(16, 185, 129, 0)" },
                                                    "100%": { boxShadow: "0 0 0 0 rgba(16, 185, 129, 0)" },
                                                },
                                            }}
                                        />
                                        <Typography variant="caption" sx={{ fontWeight: 900, letterSpacing: 0.5 }}>
                                            {t("web_mockup_live", "LIVE WEBRTC HALL ACTIVE")}
                                        </Typography>
                                    </Box>
                                    <Typography variant="caption" sx={{ fontWeight: 800, color: "#F2A900" }}>
                                        {t("web_mockup_join", "1-Click Join")} →
                                    </Typography>
                                </Box>
                            </Paper>
                        </Box>
                    </Box>
                </Container>
            </Box>

            {/* ================= GLOBAL TRUST STRIP ================= */}
            <Box sx={{ py: 3.5, bgcolor: mode === "light" ? "#F1F5F9" : "#111827", borderBottom: "1px solid", borderColor: "divider" }}>
                <Container maxWidth="lg">
                    <Typography variant="caption" sx={{ display: "block", textAlign: "center", fontWeight: 800, color: "text.secondary", letterSpacing: 1.5, mb: 2 }}>
                        {t("web_trusted_by", "ENGINEERED FOR INTERNATIONAL ASSOCIATIONS & NON-PROFITS WORLDWIDE")}
                    </Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: { xs: 2, sm: 4 }, alignItems: "center" }}>
                        {[
                            `🦁 ${t("web_org_lions", "Lions Clubs International")}`,
                            `⚙️ ${t("web_org_rotary", "Rotary International")}`,
                            `🌟 ${t("web_org_leo", "Leo Clubs")}`,
                            `🌍 ${t("web_org_unicef", "UNICEF Committees")}`,
                            `🏛️ ${t("web_org_jci", "JCI Chapters")}`,
                            `🇫🇮 ${t("web_org_ry", "European Societies (ry)")}`,
                        ].map((org, idx) => (
                            <Typography key={idx} variant="subtitle2" sx={{ fontWeight: 800, color: "text.primary", opacity: 0.85 }}>
                                {org}
                            </Typography>
                        ))}
                    </Box>
                </Container>
            </Box>

            {/* ================= 8-CARD ENTERPRISE FEATURE BENTO GRID ================= */}
            <Container id="features" maxWidth="lg" sx={{ py: { xs: 7, md: 10 } }}>
                <Box sx={{ textAlign: "center", maxWidth: 680, mx: "auto", mb: 6 }}>
                    <Chip label={t("web_features_kicker", "ALL-IN-ONE PLATFORM")} color="primary" size="small" sx={{ fontWeight: 900, mb: 1.5 }} />
                    <Typography variant="h3" sx={{ fontWeight: 900, color: "primary.main", fontSize: { xs: "1.8rem", sm: "2.4rem" }, mb: 1.5 }}>
                        {t("web_features_heading", "Everything Your Association Needs. Zero Fragmentation.")}
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        {t("web_features_subheading", "Replace fragmented messaging apps, external video links, scattered text files, and complex desktop spreadsheets with one intuitive cloud workspace.")}
                    </Typography>
                </Box>

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 2.5 }}>
                    {features.map((feat, idx) => (
                        <Card
                            key={idx}
                            elevation={2}
                            sx={{
                                borderRadius: 4,
                                transition: "transform 0.25s ease, box-shadow 0.25s ease",
                                border: "1px solid",
                                borderColor: "divider",
                                display: "flex",
                                flexDirection: "column",
                                "&:hover": {
                                    transform: "translateY(-8px)",
                                    boxShadow: "0 20px 36px rgba(0, 47, 108, 0.14)",
                                    borderColor: "#F2A900",
                                },
                            }}
                        >
                            <CardContent sx={{ p: 3, flex: 1 }}>
                                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2.2 }}>
                                    <Box
                                        sx={{
                                            width: 60,
                                            height: 60,
                                            borderRadius: 3,
                                            bgcolor: "rgba(0, 47, 108, 0.06)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                        }}
                                    >
                                        {feat.icon}
                                    </Box>
                                    {feat.badge && (
                                        <Chip
                                            label={feat.badge}
                                            size="small"
                                            sx={{
                                                bgcolor: "rgba(242, 169, 0, 0.16)",
                                                color: mode === "dark" ? "#F2A900" : "#002F6C",
                                                fontWeight: 900,
                                                fontSize: "0.68rem",
                                            }}
                                        />
                                    )}
                                </Box>
                                <Typography variant="h6" sx={{ fontWeight: 900, mb: 1, color: "text.primary", fontSize: "1.08rem", lineHeight: 1.3 }}>
                                    {feat.title}
                                </Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                                    {feat.desc}
                                </Typography>
                            </CardContent>
                        </Card>
                    ))}
                </Box>
            </Container>

            {/* ================= LIVE SYNCED PRICING MATRIX ================= */}
            <Box id="pricing" sx={{ py: { xs: 7, md: 10 }, bgcolor: mode === "light" ? "#F8FAFC" : "#0F172A" }}>
                <Container maxWidth="lg">
                    <Box sx={{ textAlign: "center", maxWidth: 680, mx: "auto", mb: 5 }}>
                        <Chip label={t("web_pricing_kicker", "TRANSPARENT SAAS PRICING")} color="warning" size="small" sx={{ fontWeight: 900, mb: 1.5 }} />
                        <Typography variant="h3" sx={{ fontWeight: 900, color: "primary.main", fontSize: { xs: "1.8rem", sm: "2.4rem" }, mb: 1.5 }}>
                            {t("web_pricing_heading", "Simple, Predictable Plans for Every Club Size")}
                        </Typography>
                        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                            {t("web_pricing_sub_dynamic", { days: pricing.default_trial_days, defaultValue: `Zero hidden transaction commissions on SEPA bank transfers. ${pricing.default_trial_days}-day risk-free pilot included.` })}
                        </Typography>

                        {/* Monthly / Yearly Toggle */}
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1.5, bgcolor: "background.paper", px: 2.5, py: 0.8, borderRadius: 4, border: "1px solid", borderColor: "divider", flexWrap: "wrap", justifyContent: "center" }}>
                            <Typography variant="body2" sx={{ fontWeight: !yearlyBilling ? 900 : 600 }}>
                                {t("web_monthly", "Monthly")}
                            </Typography>
                            <Switch checked={yearlyBilling} onChange={(e) => setYearlyBilling(e.target.checked)} color="primary" />
                            <Typography variant="body2" sx={{ fontWeight: yearlyBilling ? 900 : 600 }}>
                                {t("web_yearly", "Yearly")}
                            </Typography>
                            <Chip label={setupFeeLabel} size="small" color="success" sx={{ fontWeight: 900 }} />
                        </Box>
                    </Box>

                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
                            gap: { xs: 4, md: 3 },
                            pt: 2,
                            alignItems: "stretch",
                        }}
                    >
                        {/* Tier 1: Flex Per-Member Plan (Includes Video Calling + Core Collaboration) */}
                        <Card
                            elevation={2}
                            sx={{
                                borderRadius: 4,
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                p: 3,
                                border: "1px solid",
                                borderColor: "divider",
                            }}
                        >
                            <Box>
                                <Typography variant="h6" sx={{ fontWeight: 900, color: "primary.main" }}>
                                    {t("plan_flex_name", "Flex Per-Member Plan")}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5, minHeight: { md: 36 } }}>
                                    {t("web_plan_flex_desc", "Ideal for small local societies & micro-chapters (5–20 members)")}
                                </Typography>
                                <Typography variant="h3" sx={{ fontWeight: 900, my: 2.5, color: "text.primary" }}>
                                    €{yearlyBilling ? pricing.per_member_yearly_eur.toFixed(2) : pricing.per_member_monthly_eur.toFixed(2)}
                                    <Typography component="span" variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                                        {" "}/ {t("web_per_member", "member")} / {yearlyBilling ? t("per_year", "Year") : t("per_month", "Month")}
                                    </Typography>
                                </Typography>
                                <Divider sx={{ mb: 2.2 }} />
                                <Stack spacing={1.25}>
                                    {[
                                        t("web_b_flex_video", "Built-In HD Audio & Video Meetings"),
                                        t("web_b_flex_2", "Club Chat Channels & Live Translation"),
                                        t("web_b_flex_3", "Events, Smart Calendar & Duty Shifts"),
                                        t("web_b_flex_1", "Digital Membership Cards & QR Pass"),
                                        t("web_b_flex_4", "Cryptographic Secret Voting & Social Wall"),
                                    ].map((item, i) => (
                                        <Box key={i} sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                                            <CheckCircleIcon color="success" fontSize="small" sx={{ mt: 0.2, flexShrink: 0 }} />
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{item}</Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            </Box>
                            <Button
                                fullWidth
                                variant="outlined"
                                size="large"
                                onClick={() => handleOpenPilot(t("plan_flex_name", "Flex Per-Member Plan"))}
                                sx={{ mt: 4, fontWeight: 900, borderRadius: 3, minHeight: 46 }}
                            >
                                {t("web_start_pilot_dynamic", { days: pricing.default_trial_days, defaultValue: `Start ${pricing.default_trial_days}-Day Pilot` })}
                            </Button>
                        </Card>

                        {/* Tier 2: Club Executive Plan (Full Governance, Treasury & Video Controls) */}
                        <Card
                            elevation={8}
                            sx={{
                                borderRadius: 4,
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                p: 3,
                                pt: 4,
                                border: "2.5px solid #F2A900",
                                position: "relative",
                                overflow: "visible",
                                transform: { md: "scale(1.03)" },
                            }}
                        >
                            <Chip
                                label={t("web_most_popular", "MOST POPULAR")}
                                sx={{
                                    position: "absolute",
                                    top: -15,
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    bgcolor: "#F2A900",
                                    color: "#002F6C",
                                    fontWeight: 900,
                                    letterSpacing: 0.6,
                                    px: 1.2,
                                    boxShadow: "0 4px 12px rgba(242, 169, 0, 0.45)",
                                }}
                            />
                            <Box>
                                <Typography variant="h6" sx={{ fontWeight: 900, color: "primary.main" }}>
                                    {t("plan_exec_name", "Club Executive Plan")}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5, minHeight: { md: 36 } }}>
                                    {t("web_plan_exec_desc", "Built for Lions, Rotary & JCI chapters (up to 75 members)")}
                                </Typography>
                                <Typography variant="h3" sx={{ fontWeight: 900, my: 2.5, color: "primary.main" }}>
                                    €{yearlyBilling ? pricing.club_executive_yearly_eur.toFixed(0) : pricing.club_executive_monthly_eur.toFixed(0)}
                                    <Typography component="span" variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                                        {" "}/ {t("web_per_club", "club")} / {yearlyBilling ? t("per_year", "Year") : t("per_month", "Month")}
                                    </Typography>
                                </Typography>
                                <Divider sx={{ mb: 2.2 }} />
                                <Stack spacing={1.25}>
                                    {[
                                        t("web_b_exec_1", "Everything in Flex Plan (incl. Video Calls)"),
                                        t("web_b_exec_video_pro", "Selected-Member Calls & Screen Share Controls"),
                                        t("web_b_exec_3", "MOM Document Editor & A4 Letterheads"),
                                        t("web_b_exec_4", "Spreadsheet Studio & Auditor .xlsx Export"),
                                        t("web_b_exec_6", "SEPA Viitenumero & MobilePay Dues Engine"),
                                        t("web_b_exec_5", "Custom Club Crest & Brand Colors"),
                                    ].map((item, i) => (
                                        <Box key={i} sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                                            <CheckCircleIcon color="success" fontSize="small" sx={{ mt: 0.2, flexShrink: 0 }} />
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{item}</Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            </Box>
                            <Button
                                fullWidth
                                variant="contained"
                                size="large"
                                onClick={() => handleOpenPilot(t("plan_exec_name", "Club Executive Plan"))}
                                sx={{ mt: 4, fontWeight: 900, borderRadius: 3, minHeight: 46, bgcolor: "#002F6C", "&:hover": { bgcolor: "#001f4d" } }}
                            >
                                {t("web_start_pilot_dynamic", { days: pricing.default_trial_days, defaultValue: `Start ${pricing.default_trial_days}-Day Pilot` })}
                            </Button>
                        </Card>

                        {/* Tier 3: District Wholesale License */}
                        <Card
                            elevation={2}
                            sx={{
                                borderRadius: 4,
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                p: 3,
                                border: "1px solid",
                                borderColor: "divider",
                            }}
                        >
                            <Box>
                                <Typography variant="h6" sx={{ fontWeight: 900, color: "primary.main" }}>
                                    {t("plan_district_name", "District Wholesale License")}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5, minHeight: { md: 36 } }}>
                                    {t("web_plan_dist_desc", "For Regional Districts & National Federations (10+ clubs)")}
                                </Typography>
                                <Typography variant="h3" sx={{ fontWeight: 900, my: 2.5, color: "text.primary" }}>
                                    €{pricing.district_bundle_yearly_eur.toFixed(0)}
                                    <Typography component="span" variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                                        {" "}/ {t("web_per_club", "club")} / {t("per_year", "Year")}
                                    </Typography>
                                </Typography>
                                <Divider sx={{ mb: 2.2 }} />
                                <Stack spacing={1.25}>
                                    {[
                                        t("web_b_dist_1", "Full Club Executive Suite & Video Calls for All Clubs"),
                                        t("web_b_dist_2", "District Governor Command Center"),
                                        t("web_b_dist_3", "1-Click Circular Broadcasts (Piirikirjeet)"),
                                        t("web_b_dist_4", "District Convention Calendar Sync"),
                                        t("web_b_dist_5", "Dedicated Onboarding & Migration"),
                                    ].map((item, i) => (
                                        <Box key={i} sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                                            <CheckCircleIcon color="success" fontSize="small" sx={{ mt: 0.2, flexShrink: 0 }} />
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{item}</Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            </Box>
                            <Button
                                fullWidth
                                variant="outlined"
                                size="large"
                                onClick={() => handleOpenPilot(t("plan_district_name", "District Wholesale License"))}
                                sx={{ mt: 4, fontWeight: 900, borderRadius: 3, minHeight: 46 }}
                            >
                                {t("web_contact_sales", "Request District Demo")}
                            </Button>
                        </Card>
                    </Box>
                </Container>
            </Box>

            {/* ================= SECURITY & GDPR FOOTER ================= */}
            <Box id="security" sx={{ py: 6, bgcolor: "#001738", color: "white" }}>
                <Container maxWidth="lg">
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 3, mb: 4 }}>
                        <Box>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                                <ChatUpLogo size={32} />
                                <Typography variant="h6" sx={{ fontWeight: 900 }}>
                                    <ChatUpTitle color="white" />
                                </Typography>
                            </Box>
                            <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.7)", maxWidth: 420 }}>
                                {t("web_footer_desc", "Built in Finland for civic associations across the globe. Hosted securely in AWS Europe Central 1 (Frankfurt).")}
                            </Typography>
                        </Box>

                        <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", gap: 1 }}>
                            <Chip icon={<PublicIcon sx={{ color: "#F2A900 !important" }} />} label={t("web_badge_langs", "4 Languages (EN/FI/SV/DE)")} sx={{ bgcolor: "rgba(255,255,255,0.1)", color: "white", fontWeight: 700 }} />
                            <Chip icon={<SecurityIcon sx={{ color: "#10B981 !important" }} />} label={t("gdpr_compliant_badge", "EU GDPR Compliant")} sx={{ bgcolor: "rgba(255,255,255,0.1)", color: "white", fontWeight: 700 }} />
                        </Stack>
                    </Box>

                    <Divider sx={{ borderColor: "rgba(255,255,255,0.15)", mb: 3 }} />

                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
                        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.65)" }}>
                            {t("all_rights_reserved", "All rights reserved © 2027 heimodesk.fi")}
                        </Typography>
                        <Stack direction="row" spacing={3}>
                            <Typography
                                variant="caption"
                                onClick={() => setPageView("privacy")}
                                sx={{ cursor: "pointer", textDecoration: "underline", color: "rgba(255,255,255,0.8)" }}
                            >
                                {t("privacy_policy_link", "Privacy Policy")}
                            </Typography>
                            <Typography
                                variant="caption"
                                onClick={() => setPageView("terms")}
                                sx={{ cursor: "pointer", textDecoration: "underline", color: "rgba(255,255,255,0.8)" }}
                            >
                                {t("terms_of_service_link", "Terms of Service")}
                            </Typography>
                            <Typography
                                variant="caption"
                                onClick={() => setPageView("login")}
                                sx={{ cursor: "pointer", fontWeight: 800, color: "#F2A900" }}
                            >
                                {t("sign_in_button", "Sign In")}
                            </Typography>
                        </Stack>
                    </Box>
                </Container>
            </Box>

            {/* ================= MOBILE FLOATING BOTTOM DOCK ================= */}
            {isMobile && (
                <Paper
                    elevation={16}
                    sx={{
                        position: "fixed",
                        bottom: 0,
                        left: 0,
                        right: 0,
                        zIndex: 1300,
                        borderTop: "1.5px solid rgba(242, 169, 0, 0.4)",
                        pb: "max(8px, env(safe-area-inset-bottom, 0px))",
                        pt: 0.5,
                        bgcolor: mode === "light" ? "rgba(0, 35, 82, 0.94)" : "rgba(15, 23, 42, 0.94)",
                        backdropFilter: "blur(20px)",
                        boxShadow: "0 -8px 26px rgba(0, 0, 0, 0.35)",
                    }}
                >
                    <BottomNavigation
                        showLabels
                        value={bottomNavVal}
                        onChange={(_, val) => {
                            setBottomNavVal(val);
                            if (val === 0) scrollToSection("hero-top");
                            if (val === 1) scrollToSection("features");
                            if (val === 2) scrollToSection("pricing");
                            if (val === 3) scrollToSection("security");
                            if (val === 4) setPageView("login");
                        }}
                        sx={{
                            height: 60,
                            bgcolor: "transparent",
                            "& .MuiBottomNavigationAction-root": {
                                minWidth: "auto",
                                px: 0.6,
                                py: 0.5,
                                color: "rgba(255, 255, 255, 0.7)",
                                "& .MuiSvgIcon-root": { fontSize: 24 },
                                "& .MuiBottomNavigationAction-label": {
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    mt: 0.3,
                                    color: "rgba(255, 255, 255, 0.8)",
                                },
                                "&.Mui-selected": {
                                    color: "#F2A900",
                                    "& .MuiSvgIcon-root": { color: "#F2A900", transform: "scale(1.15)" },
                                    "& .MuiBottomNavigationAction-label": { color: "#F2A900", fontWeight: 900 },
                                },
                            },
                        }}
                    >
                        <BottomNavigationAction label={t("nav_home", "Home")} icon={<HomeRoundedIcon />} />
                        <BottomNavigationAction label={t("web_nav_features", "Features")} icon={<StarRoundedIcon />} />
                        <BottomNavigationAction label={t("web_nav_pricing", "Pricing")} icon={<LocalOfferRoundedIcon />} />
                        <BottomNavigationAction label={t("web_nav_security", "GDPR")} icon={<VerifiedUserRoundedIcon />} />
                        <BottomNavigationAction
                            label={t("sign_in_button", "Sign In")}
                            icon={<LoginIcon />}
                            sx={{ "& .MuiBottomNavigationAction-label": { color: "#F2A900 !important", fontWeight: 900 } }}
                        />
                    </BottomNavigation>
                </Paper>
            )}

            {/* ================= DYNAMIC FREE PILOT REQUEST MODAL ================= */}
            <Dialog
                open={openPilotModal}
                onClose={() => !pilotSubmitting && setOpenPilotModal(false)}
                maxWidth="xs"
                fullWidth
                sx={{ "& .MuiDialog-paper": { m: 2, borderRadius: 4 } }}
            >
                <DialogTitle sx={{ fontWeight: 900, color: "primary.main", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>🚀 {t("web_pilot_modal_dynamic", { days: pricing.default_trial_days, defaultValue: `Request ${pricing.default_trial_days}-Day Free Pilot` })}</span>
                    <IconButton size="small" onClick={() => setOpenPilotModal(false)} disabled={pilotSubmitting}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Box component="form" onSubmit={handlePilotSubmit}>
                    <DialogContent dividers>
                        {pilotError && (
                            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                                {pilotError}
                            </Alert>
                        )}
                        {pilotSubmitted ? (
                            <Alert severity="success" sx={{ borderRadius: 3 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 900 }}>
                                    {t("web_pilot_success_title", "Pilot Request Received!")}
                                </Typography>
                                <Typography variant="body2" sx={{ mt: 0.5 }}>
                                    {t(
                                        "web_pilot_success_desc",
                                        "Thank you! Your club workspace request has been recorded. Our onboarding team in Finland will reach out shortly with your workspace credentials."
                                    )}
                                </Typography>
                            </Alert>
                        ) : (
                            <Stack spacing={1.5}>
                                <Chip label={`${t("web_selected_prefix", "Selected")}: ${selectedPlanName}`} color="primary" size="small" sx={{ fontWeight: 800, alignSelf: "flex-start" }} />
                                <TextField
                                    fullWidth
                                    required
                                    size="small"
                                    label={t("club_name", "Club / Association Name")}
                                    value={orgName}
                                    onChange={(e) => setOrgName(e.target.value)}
                                    placeholder="e.g. Lions Club Varkaus"
                                />
                                <TextField
                                    fullWidth
                                    required
                                    size="small"
                                    label={t("web_country_district", "Country & District (if applicable)")}
                                    value={countryDistrict}
                                    onChange={(e) => setCountryDistrict(e.target.value)}
                                    placeholder="e.g. Finland, District 107-K"
                                />
                                <TextField
                                    fullWidth
                                    required
                                    size="small"
                                    label={t("member_name", "Your Full Name")}
                                    value={contactName}
                                    onChange={(e) => setContactName(e.target.value)}
                                />
                                <TextField
                                    fullWidth
                                    required
                                    type="email"
                                    size="small"
                                    label={t("email_label", "Official Email Address")}
                                    value={contactEmail}
                                    onChange={(e) => setContactEmail(e.target.value)}
                                />
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={t("phone_label", "Phone Number")}
                                    value={contactPhone}
                                    onChange={(e) => setContactPhone(e.target.value)}
                                    placeholder="+358 40 1234567"
                                />
                                <TextField
                                    fullWidth
                                    type="number"
                                    size="small"
                                    label={t("web_est_members", "Estimated Active Members")}
                                    value={memberCount}
                                    onChange={(e) => setMemberCount(e.target.value)}
                                />
                            </Stack>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        {pilotSubmitted ? (
                            <Button fullWidth variant="contained" onClick={() => setOpenPilotModal(false)} sx={{ fontWeight: 800 }}>
                                {t("close_btn", "Close")}
                            </Button>
                        ) : (
                            <>
                                <Button onClick={() => setOpenPilotModal(false)} disabled={pilotSubmitting}>
                                    {t("cancel_btn", "Cancel")}
                                </Button>
                                <Button type="submit" variant="contained" disabled={pilotSubmitting} sx={{ fontWeight: 900, bgcolor: "#002F6C" }}>
                                    {pilotSubmitting ? <CircularProgress size={20} color="inherit" /> : t("web_submit_pilot", "Submit Pilot Request")}
                                </Button>
                            </>
                        )}
                    </DialogActions>
                </Box>
            </Dialog>
        </Box>
    );
};