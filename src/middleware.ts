// chatup/frontend/src/middleware.ts
export const config = {
    matcher: [
        /*
         * Match all request paths except for:
         * 1. /api/* (API endpoints)
         * 2. /_next/*, /static/*, favicon, static images, pwa manifest, sw.js
         */
        "/((?!api|_next|static|[\\w-]+\\.\\w+).*)",
    ],
};

export default function middleware(request: Request) {
    const url = new URL(request.url);
    const hostname = url.hostname.toLowerCase();

    // Skip local development and Vercel preview environments
    if (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.endsWith(".vercel.app")
    ) {
        return;
    }

    // Vercel Edge automatically injects the ISO 3166-1 alpha-2 country code
    const country = (request.headers.get("x-vercel-ip-country") || "").toUpperCase();

    const isFinlandDomain = hostname === "heimodesk.fi" || hostname === "www.heimodesk.fi";
    const isGlobalDomain = hostname === "heimodesk.com" || hostname === "www.heimodesk.com";

    // 1. Visitor is in Finland (FI) but visited .com -> Redirect to www.heimodesk.fi
    if (country === "FI" && isGlobalDomain) {
        url.hostname = "www.heimodesk.fi";
        url.port = "";
        return Response.redirect(url.toString(), 307);
    }

    // 2. Visitor is outside Finland (or country is known and != FI) but visited .fi -> Redirect to www.heimodesk.com
    if (country && country !== "FI" && isFinlandDomain) {
        url.hostname = "www.heimodesk.com";
        url.port = "";
        return Response.redirect(url.toString(), 307);
    }
}