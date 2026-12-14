import { NextRequest, NextResponse } from "next/server";

/**
 * Exam Hall Mode (docs/EXAM_HALL_MODE.md, 9.4): a device with a live exam session is sent back to
 * its exam from every page, before any page code runs. Reads the token payload only (no
 * verification); the API is the authority, this is for experience.
 */
function examHallRedirect(req: NextRequest): NextResponse | null {
  const token = req.cookies.get("qefas_exam")?.value;
  if (!token) return null;
  const path = req.nextUrl.pathname;
  if (path === "/exam" || path.startsWith("/exam/")) return null;
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as { examId?: string; exp?: number };
    if (!payload.examId || typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) return null;
    if (!/^[A-Za-z0-9-]{1,64}$/.test(payload.examId)) return null;
    return NextResponse.redirect(new URL(`/exam/${payload.examId}/live`, req.url));
  } catch {
    return null;
  }
}

export function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const host = req.headers.get("host") || "";

  // 0. Normalize duplicate slashes (e.g. //join/school/... -> /join/school/...)
  if (url.pathname.includes("//")) {
    const cleanPath = url.pathname.replace(/\/+/g, "/");
    const cleanUrl = new URL(cleanPath, req.url);
    cleanUrl.search = url.search;
    return NextResponse.redirect(cleanUrl);
  }

  // 1. Exclude static assets, API routes, and standard next components
  if (
    url.pathname.startsWith("/_next") ||
    url.pathname.startsWith("/api") ||
    url.pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // 1b. Exam-first routing for a device in the middle of a supervised exam.
  const examRedirect = examHallRedirect(req);
  if (examRedirect) return examRedirect;

  // 2. Extract subdomain
  let subdomain = "";

  // System-level subdomains that are NOT school tenants
  const SYSTEM_SUBDOMAINS = new Set(["www", "flexiti", "localhost", "lvh", "schoolhub", "staging", "api", "cdn", "mail"]);

  // Known staging/preview apex patterns (e.g. myschool.staging.qefas.com)
  const STAGING_APEX_SUFFIXES = ["staging.qefas.com", "preview.qefas.com"];

  if (host.includes("localhost") || host.includes("lvh.me")) {
    const parts = host.split(".");
    if (parts.length > 1) {
      if (host.includes("lvh.me")) {
        parts.pop(); // me:3000
        parts.pop(); // lvh
      } else {
        parts.pop(); // localhost:3000
      }
      subdomain = parts.join(".");
    }
  } else {
    // Check for staging/preview apex environments first
    const matchedStagingApex = STAGING_APEX_SUFFIXES.find(apex => host === apex || host.endsWith(`.${apex}`));
    if (matchedStagingApex) {
      const withoutApex = host.slice(0, host.length - matchedStagingApex.length - 1);
      subdomain = withoutApex;
    } else {
      // Normal production: subdomain.qefas.com
      const parts = host.split(".");
      if (parts.length > 2) {
        parts.pop(); // com
        parts.pop(); // qefas (or main domain)
        subdomain = parts.join(".");
      }
    }
  }

  // Strip leading 'www.' if present
  if (subdomain.startsWith("www.")) {
    subdomain = subdomain.substring(4);
  }

  // 3. Exclude main domain and system subdomains
  if (!subdomain || SYSTEM_SUBDOMAINS.has(subdomain)) {
    return NextResponse.next();
  }

  // 4. Exclude system pages that should not be multitenant rewritten
  const systemPaths = [
    "/dashboard",
    "/login",
    "/signup",
    "/verification",
    "/onboarding",
    "/checkout",
    "/unauthorized",
    "/pricing",
    "/features",
    "/join",
    "/auth",
    "/privacy",
    "/terms",
    "/data-deletion",
    "/exam",
    "/latex",
  ];

  const isSystemPath = systemPaths.some(path =>
    url.pathname === path || url.pathname.startsWith(`${path}/`)
  );

  if (isSystemPath) {
    if (url.pathname.startsWith("/dashboard")) {
      const token = req.cookies.get("token")?.value;
      const isPaymentCallback =
        url.searchParams.has("tx_ref") ||
        url.searchParams.has("reference") ||
        url.searchParams.has("transaction_id") ||
        url.searchParams.has("payment") ||
        url.searchParams.has("pass");

      if (!token && !isPaymentCallback) {
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("redirect", `${url.pathname}${url.search}`);
        return NextResponse.redirect(loginUrl);
      }

      if (url.pathname.startsWith("/dashboard/teacher") && token) {
        try {
          const payloadBase64 = token.split(".")[1];
          const base64 = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
          const decodedPayload = JSON.parse(atob(base64));

          if (decodedPayload.userType !== "TEACHER") {
            return NextResponse.redirect(new URL("/unauthorized", req.url));
          }
        } catch (e) {
          // Let client-side protection handle invalid token formats
        }
      }
    }

    return NextResponse.next();
  }

  // 5. Rewrite to /subdomain/[subdomain] dynamic route
  if (url.pathname.startsWith(`/${subdomain}`)) {
    return NextResponse.next();
  }

  return NextResponse.rewrite(
    new URL(`/${subdomain}${url.pathname}`, req.url)
  );
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
