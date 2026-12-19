import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const MUTABLE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Avoid duplicate rows: these routes call logBusinessActivity with human-readable text. */
function shouldSkipGenericApiLog(method: string, pathname: string): boolean {
    const path = pathname.replace(/\/+$/, "") || "/";
    const m = method.toUpperCase();

    if (m === "POST" && path === "/api/register") return true;
    if (m === "POST" && path === "/api/corporate/register") return true;
    if (m === "POST" && path === "/api/products") return true;
    if (
        (m === "PUT" || m === "DELETE") &&
        /^\/api\/products\/[^/]+$/.test(path)
    ) {
        return true;
    }
    if (m === "POST" && path === "/api/messages") return true;
    if (m === "POST" && path === "/api/contact") return true;
    if (m === "POST" && path === "/api/orders") return true;
    if (
        path.startsWith("/api/admin/invoices") &&
        ["POST", "PATCH", "DELETE"].includes(m)
    ) {
        return true;
    }
    if (
        path.startsWith("/api/admin/purchases") &&
        ["POST", "DELETE"].includes(m)
    ) {
        return true;
    }
    if (m === "POST" && path.startsWith("/api/admin/quotations/send")) {
        return true;
    }
    if (
        (path === "/api/admin/quotations" ||
            path.startsWith("/api/admin/quotations?")) &&
        ["POST", "PATCH", "DELETE"].includes(m)
    ) {
        return true;
    }
    if (
        path.startsWith("/api/admin/suppliers") &&
        ["POST", "PUT", "DELETE"].includes(m)
    ) {
        return true;
    }
    if (
        path.startsWith("/api/admin/internal-expenses") &&
        ["POST", "PATCH", "DELETE"].includes(m)
    ) {
        return true;
    }
    if (
        m === "POST" &&
        /^\/api\/admin\/messages\/[^/]+$/.test(path)
    ) {
        return true;
    }
    if (
        m === "PATCH" &&
        /^\/api\/admin\/messages\/[^/]+\/close$/.test(path)
    ) {
        return true;
    }
    return false;
}

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const method = request.method;

    const logSecret = process.env["ACTIVITY_LOG_INTERNAL_SECRET"];
    const authSecret = process.env["NEXTAUTH_SECRET"];

    // Phase 2 (B-16) defense in depth: every /api/admin route needs
    // an ADMIN token at the edge, so a future route that forgets its
    // inline check is not public by default. Inline route checks
    // stay the authority. One deliberate exception: GET shipping
    // zones is the public checkout data source.
    const isPublicShippingRead =
        method === "GET" && pathname.replace(/\/+$/, "") === "/api/admin/shipping";
    // Item 1: a signed in customer/company may download the PDF of a
    // quotation issued to them. This exception only lets an
    // authenticated token reach the exact PDF route; the route
    // itself enforces owner-or-admin and returns 403 otherwise.
    const isQuotationPdfRead =
        method === "GET" &&
        pathname.replace(/\/+$/, "") === "/api/admin/quotations/pdf";
    if (
        pathname.startsWith("/api/admin/") &&
        !isPublicShippingRead &&
        !isQuotationPdfRead
    ) {
        if (!authSecret) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        let role: unknown = null;
        try {
            const token = await getToken({ req: request, secret: authSecret });
            role = token?.role ?? null;
            if (!token) {
                return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
            }
        } catch {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (role !== "ADMIN") {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
    }

    if (!logSecret || !authSecret) {
        return NextResponse.next();
    }

    if (!pathname.startsWith("/api/")) {
        return NextResponse.next();
    }
    if (pathname.startsWith("/api/auth/")) {
        return NextResponse.next();
    }
    if (pathname.startsWith("/api/internal/")) {
        return NextResponse.next();
    }
    if (!MUTABLE.has(method)) {
        return NextResponse.next();
    }

    if (shouldSkipGenericApiLog(method, pathname)) {
        return NextResponse.next();
    }

    let token: Record<string, unknown> | null = null;
    try {
        const t = await getToken({ req: request, secret: authSecret });
        token = t as Record<string, unknown> | null;
    } catch {
        token = null;
    }

    const ip =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip") ||
        "";
    const ua = request.headers.get("user-agent") || "";

    const payload = {
        userId: (token?.sub as string) ?? null,
        userEmail: (token?.email as string) ?? null,
        userRole: (token?.role as string) ?? null,
        username: (token?.username as string) ?? null,
        action: `API_${method}`,
        category: "api",
        summary: `${method} ${pathname}`.slice(0, 500),
        path: pathname,
        method,
        metadata: { source: "middleware" },
        ip: ip || null,
        userAgent: ua || null,
    };

    // R0 (B2-02): the ingest URL is a fixed configured origin, never
    // derived from request host information. A spoofed Host header
    // must not be able to make the server POST its internal secret
    // to an attacker origin. INTERNAL_ACTIVITY_LOG_URL may point at
    // the real internal origin in production; the default is the
    // local development server on loopback.
    const configuredBase =
        process.env["INTERNAL_ACTIVITY_LOG_URL"] || "http://127.0.0.1:3000";
    let logUrl: URL;
    try {
        const base = new URL(configuredBase);
        if (base.protocol !== "http:" && base.protocol !== "https:") {
            return NextResponse.next();
        }
        logUrl = new URL("/api/internal/activity", base.origin);
    } catch {
        return NextResponse.next();
    }
    fetch(logUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-internal-log-secret": logSecret,
        },
        body: JSON.stringify(payload),
    }).catch(() => {});

    return NextResponse.next();
}

export const config = {
    matcher: ["/api/:path*"],
};
