// chatup/frontend/src/App.tsx
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppThemeProvider } from "./theme/ThemeContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { RealtimeProvider } from "./context/RealtimeContext";
import { LandingPage } from "./pages/LandingPage";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { DistrictGovernorDashboard } from "./pages/DistrictGovernorDashboard";
import { VerifyMember } from "./pages/VerifyMember";
import { ChangePasswordModal } from "./components/ChangePasswordModal";
import { IncomingCallModal } from "./components/IncomingCallModal";
import { Calling } from "./pages/Calling";
import { PushNotificationPrompt } from "./components/PushNotificationPrompt";
import { subscribeToPushNotifications } from "./utils/pushManager";
import apiClient from "./api/client";

// ================= GEO-IP DOMAIN ROUTER =================
// Finland -> www.heimodesk.fi | Rest of the World -> www.heimodesk.com
const checkAndRouteDomain = () => {
  if (typeof window === "undefined") return;

  const hostname = window.location.hostname.toLowerCase();

  // Skip local development and Vercel preview URLs
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".vercel.app")
  ) {
    return;
  }

  const isFinlandDomain = hostname === "heimodesk.fi" || hostname === "www.heimodesk.fi";
  const isGlobalDomain = hostname === "heimodesk.com" || hostname === "www.heimodesk.com";

  // Only route if user is on one of our official production domains
  if (!isFinlandDomain && !isGlobalDomain) return;

  // Lightweight cached Geo lookup
  const cachedCountry = sessionStorage.getItem("__heimodesk_geo_country__");

  const evaluateAndRedirect = (countryCode: string) => {
    const isFinlandUser = countryCode === "FI";
    const currentFullUrl = window.location.href;

    if (isFinlandUser && isGlobalDomain) {
      const targetUrl = currentFullUrl.replace(/www\.heimodesk\.com|heimodesk\.com/i, "www.heimodesk.fi");
      if (targetUrl !== currentFullUrl) {
        window.location.replace(targetUrl);
      }
    } else if (!isFinlandUser && countryCode && isFinlandDomain) {
      const targetUrl = currentFullUrl.replace(/www\.heimodesk\.fi|heimodesk\.fi/i, "www.heimodesk.com");
      if (targetUrl !== currentFullUrl) {
        window.location.replace(targetUrl);
      }
    }
  };

  if (cachedCountry) {
    evaluateAndRedirect(cachedCountry);
  } else {
    // Fast CDN-backed country detector
    fetch("https://ipapi.co/country/", { cache: "force-cache" })
      .then((res) => res.text())
      .then((countryText) => {
        const clean = (countryText || "").trim().toUpperCase();
        if (clean && clean.length === 2) {
          sessionStorage.setItem("__heimodesk_geo_country__", clean);
          evaluateAndRedirect(clean);
        }
      })
      .catch(() => {
        // Fallback: Check user's browser language / timezone if IP lookup blocked
        try {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
          if (tz.includes("Helsinki") && isGlobalDomain) {
            window.location.replace(window.location.href.replace(/www\.heimodesk\.com|heimodesk\.com/i, "www.heimodesk.fi"));
          }
        } catch { }
      });
  }
};

const AppContent: React.FC = () => {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const [activeCallRoomId, setActiveCallRoomId] = useState<string | null>(null);
  const [activeCallType, setActiveCallType] = useState<"video" | "audio">("video");

  // Run Geo-Domain router on startup
  useEffect(() => {
    checkAndRouteDomain();
  }, []);

  // Detect if app is running as an installed PWA on iOS, Android, or Desktop
  const isInstalledPWA =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (window.navigator as any).standalone === true ||
    new URLSearchParams(window.location.search).get("source") === "pwa";

  useEffect(() => {
    const savedLang = localStorage.getItem("chatup_lang");
    if (savedLang) {
      i18n.changeLanguage(savedLang);
    }
  }, [i18n]);

  useEffect(() => {
    if (user && "Notification" in window && Notification.permission === "granted") {
      subscribeToPushNotifications().catch(() => { });
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const room = params.get("room");
    const type = (params.get("type") as "video" | "audio" | null) || "video";

    if (room) {
      window.history.replaceState({}, document.title, window.location.pathname);
      apiClient
        .get<{ is_active: boolean }>(`/calling/room-status?room_id=${encodeURIComponent(room)}`)
        .then((res) => {
          if (res.data.is_active) {
            setActiveCallRoomId(room);
            setActiveCallType(type);
          } else {
            console.log("Call was already concluded by the host.");
          }
        })
        .catch(() => { });
    }
  }, [user]);

  // 1. Zero-Barrier Public Dynamic QR Verification Bypass (No Login Required)
  if (window.location.pathname.startsWith("/verify-member")) {
    return <VerifyMember />;
  }

  // 2. Unauthenticated Users: Installed PWA goes straight to Login; Web visitors see Commercial LandingPage
  if (!user) {
    return isInstalledPWA ? <Login /> : <LandingPage />;
  }

  // 3. Active Call Signaling View
  if (activeCallRoomId) {
    return (
      <Calling
        initialRoomId={activeCallRoomId}
        initialCallType={activeCallType}
        onBack={() => setActiveCallRoomId(null)}
      />
    );
  }

  // 4. Automatic Routing for District Governor Regional Executive Portal
  if (user.role === "DISTRICT_GOVERNOR") {
    return (
      <>
        <DistrictGovernorDashboard />
        <ChangePasswordModal />
        <IncomingCallModal onAcceptCall={(roomId, type) => {
          setActiveCallRoomId(roomId);
          if (type) setActiveCallType(type);
        }} />
        <PushNotificationPrompt />
      </>
    );
  }

  // 5. Club Community Member / President Dashboard
  return (
    <>
      <Dashboard />
      <ChangePasswordModal />
      <IncomingCallModal onAcceptCall={(roomId, type) => {
        setActiveCallRoomId(roomId);
        if (type) setActiveCallType(type);
      }} />
      <PushNotificationPrompt />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppThemeProvider>
      <AuthProvider>
        <RealtimeProvider>
          <AppContent />
        </RealtimeProvider>
      </AuthProvider>
    </AppThemeProvider>
  );
};

export default App;