// chatup/frontend/src/components/ChatUpLogo.tsx
import React from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../theme/ThemeContext";

interface ChatUpLogoProps {
    size?: number;
    useClubCrest?: boolean;
    srcOverride?: string;
}

export const ChatUpLogo: React.FC<ChatUpLogoProps> = ({
    size = 36,
    useClubCrest = false,
    srcOverride,
}) => {
    const { clubLogo } = useAppTheme();
    const src = srcOverride || (useClubCrest && clubLogo ? clubLogo : null) || "/chatup-logo.png";

    return (
        <Box
            component="img"
            src={src}
            alt="HeimoDESK Logo"
            sx={{
                width: size,
                height: size,
                borderRadius: "50%",
                objectFit: "cover",
                display: "inline-block",
                flexShrink: 0,
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.25)",
                border: "1.5px solid rgba(242, 169, 0, 0.55)",
            }}
        />
    );
};

interface ChatUpTitleProps {
    color?: string;
}

export const ChatUpTitle: React.FC<ChatUpTitleProps> = ({ color = "inherit" }) => {
    const { t } = useTranslation();
    const fullName = t("app_name", "HeimoDESK");

    if (fullName.toLowerCase().endsWith("desk")) {
        const prefix = fullName.slice(0, -4);
        const suffix = fullName.slice(-4);
        return (
            <Box component="span" sx={{ color, fontWeight: 900, letterSpacing: 0.4 }}>
                {prefix}
                <Box component="span" sx={{ color: "#F2A900" }}>
                    {suffix}
                </Box>
            </Box>
        );
    }

    return (
        <Box component="span" sx={{ color, fontWeight: 900 }}>
            {fullName}
        </Box>
    );
};

interface ChatUpVersionBadgeProps {
    version?: string;
}

export const ChatUpVersionBadge: React.FC<ChatUpVersionBadgeProps> = ({ version = "v1.4.0 .beta" }) => {
    return (
        <Box
            component="span"
            sx={{
                fontSize: "0.62rem",
                fontWeight: 900,
                color: "rgba(255, 255, 255, 0.75)",
                bgcolor: "rgba(255, 255, 255, 0.1)",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                borderRadius: 1.5,
                px: 0.6,
                py: 0.2,
                ml: 0.8,
                verticalAlign: "middle",
                letterSpacing: 0.5,
            }}
        >
            {version}
        </Box>
    );
};

interface AnimatedHeroLogoProps {
    size?: number;
    showTitle?: boolean;
}

export const AnimatedHeroLogo: React.FC<AnimatedHeroLogoProps> = ({ size = 110, showTitle = true }) => {
    const { t } = useTranslation();
    const fullName = t("app_name", "HeimoDESK");
    const hasDeskSuffix = fullName.toLowerCase().endsWith("desk");
    const prefix = hasDeskSuffix ? fullName.slice(0, -4) : fullName;
    const suffix = hasDeskSuffix ? fullName.slice(-4) : "";

    return (
        <Box
            sx={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "flex-start",
                gap: { xs: 2.2, sm: 3.2 },
                cursor: "pointer",
                transition: "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
                "&:hover": {
                    transform: "scale(1.04)",
                },
            }}
        >
            {/* The Animated Floating Icon Container (Logo Motion Preserved) */}
            <Box
                sx={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                }}
            >
                {/* Outer Breathing Golden Halo Aura */}
                <Box
                    sx={{
                        position: "absolute",
                        width: size * 1.35,
                        height: size * 1.35,
                        borderRadius: "50%",
                        background:
                            "radial-gradient(circle, rgba(242, 169, 0, 0.45) 0%, rgba(0, 47, 108, 0.25) 50%, rgba(242, 169, 0, 0) 75%)",
                        animation: "goldenHaloPulse 3s ease-in-out infinite",
                        "@keyframes goldenHaloPulse": {
                            "0%, 100%": {
                                transform: "scale(0.92)",
                                opacity: 0.6,
                                boxShadow: "0 0 30px rgba(242, 169, 0, 0.3)",
                            },
                            "50%": {
                                transform: "scale(1.12)",
                                opacity: 1,
                                boxShadow: "0 0 60px rgba(242, 169, 0, 0.65), 0 0 100px rgba(0, 47, 108, 0.4)",
                            },
                        },
                        pointerEvents: "none",
                    }}
                />

                {/* Middle Rotating Shimmer Trim */}
                <Box
                    sx={{
                        position: "absolute",
                        width: size + 14,
                        height: size + 14,
                        borderRadius: "50%",
                        background: "conic-gradient(from 0deg, #F2A900, #002F6C, #FFD54F, #00122e, #F2A900)",
                        animation: "spinTrim 8s linear infinite",
                        "@keyframes spinTrim": {
                            "100%": { transform: "rotate(360deg)" },
                        },
                        opacity: 0.85,
                        filter: "blur(2px)",
                        pointerEvents: "none",
                    }}
                />

                {/* Inner Floating Logo */}
                <Box
                    sx={{
                        position: "relative",
                        width: size,
                        height: size,
                        borderRadius: "50%",
                        p: 0.4,
                        bgcolor: "#001738",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 18px 40px rgba(0, 0, 0, 0.6), inset 0 0 15px rgba(242, 169, 0, 0.35)",
                        animation: "floatingLogo 4.5s ease-in-out infinite",
                        "@keyframes floatingLogo": {
                            "0%, 100%": {
                                transform: "translateY(0px)",
                            },
                            "50%": {
                                transform: "translateY(-8px)",
                            },
                        },
                    }}
                >
                    <Box
                        component="img"
                        src="/chatup-logo.png"
                        alt="HeimoDESK Logo"
                        sx={{
                            width: "100%",
                            height: "100%",
                            borderRadius: "50%",
                            objectFit: "cover",
                            display: "block",
                        }}
                    />
                </Box>
            </Box>

            {/* Parallel 3D Horizontal Moving Brand Name */}
            {showTitle && (
                <Box
                    sx={{
                        perspective: "900px",
                        display: "flex",
                        alignItems: "center",
                    }}
                >
                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                            transformStyle: "preserve-3d",
                            animation: "heroTitle3DHorizontal 5s ease-in-out infinite",
                            "@keyframes heroTitle3DHorizontal": {
                                "0%, 100%": {
                                    transform: "translateX(0px) rotateY(-8deg) translateZ(10px)",
                                },
                                "50%": {
                                    transform: "translateX(16px) rotateY(8deg) translateZ(26px)",
                                },
                            },
                        }}
                    >
                        <Typography
                            variant="h3"
                            sx={{
                                fontWeight: 900,
                                color: "white",
                                letterSpacing: 0.8,
                                fontSize: { xs: "1.85rem", sm: "2.75rem" },
                                lineHeight: 1,
                                display: "flex",
                                alignItems: "center",
                                textShadow: "0 10px 26px rgba(0, 0, 0, 0.65), 0 0 20px rgba(242, 169, 0, 0.25)",
                            }}
                        >
                            {prefix}
                            {suffix && (
                                <Box
                                    component="span"
                                    sx={{
                                        color: "#F2A900",
                                        background: "linear-gradient(135deg, #F2A900 0%, #FFE082 55%, #F2A900 100%)",
                                        WebkitBackgroundClip: "text",
                                        WebkitTextFillColor: "transparent",
                                        ml: "1px",
                                    }}
                                >
                                    {suffix}
                                </Box>
                            )}
                        </Typography>
                        <ChatUpVersionBadge version="v1.4.0" />
                    </Box>
                </Box>
            )}
        </Box>
    );
};