/**
 * Guards POST /auth/google and POST /auth/facebook so an identity is only
 * accepted when it has been verified:
 *
 *  - Mobile app: sends a provider token, verified here
 *      /auth/google   { googleIdToken }        → verified with Google
 *      /auth/facebook { facebookAccessToken }  → verified with the Graph API
 *    The verified identity (googleId/facebookId, email, name) replaces whatever
 *    identity fields the client sent, so they cannot be spoofed.
 *
 *  - Web app: its Next.js server routes complete OAuth themselves and send the
 *    already-verified googleId/facebookId + email. Those bare identity fields are
 *    only trusted when the request carries the shared server secret
 *    (x-internal-auth === INTERNAL_AUTH_SECRET), which browsers never see.
 *
 *  - Google `idToken` (Supabase token) keeps its existing server-side verification.
 */
import { timingSafeEqual } from "crypto";
import type { NextFunction, Request, Response } from "express";
import axios from "axios";
import { OAuth2Client } from "google-auth-library";

const googleClient = new OAuth2Client();

/** True only for trusted server-to-server calls from the web app. */
function hasInternalAuth(req: Request): boolean {
  const expected = process.env.INTERNAL_AUTH_SECRET;
  const provided = req.headers["x-internal-auth"];
  if (!expected) {
    console.error("[auth] INTERNAL_AUTH_SECRET is not set; rejecting unverified social sign-in.");
    return false;
  }
  if (typeof provided !== "string") return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function rejectUnverified(res: Response) {
  return res.status(401).json({
    success: false,
    message: "Social sign-in could not be verified. Please try again.",
  });
}

/** Web client ID plus any mobile (Android/iOS) client IDs, comma-separated. */
function googleAudiences(): string[] {
  return [process.env.GOOGLE_CLIENT_ID, process.env.AUTH_GOOGLE_ID, process.env.GOOGLE_MOBILE_CLIENT_IDS]
    .filter(Boolean)
    .flatMap((v) => String(v).split(","))
    .map((v) => v.trim())
    .filter(Boolean);
}

function reject(res: Response, message: string) {
  return res.status(401).json({ success: false, message });
}

export async function verifyGoogleIdTokenMiddleware(req: Request, res: Response, next: NextFunction) {
  const idToken = req.body?.googleIdToken;
  if (!idToken) {
    // Supabase idToken is verified downstream; bare googleId/email needs the server secret
    if (req.body?.idToken || hasInternalAuth(req)) return next();
    return rejectUnverified(res);
  }

  const audience = googleAudiences();
  if (audience.length === 0) {
    return res.status(500).json({ success: false, message: "Google sign-in is not configured on the server." });
  }

  try {
    const ticket = await googleClient.verifyIdToken({ idToken: String(idToken), audience });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      return reject(res, "Google account details could not be verified.");
    }
    if (payload.email_verified === false) {
      return reject(res, "Your Google email address is not verified.");
    }

    req.body = {
      ...req.body,
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name || req.body.name || null,
      emailVerified: true,
    };
    delete req.body.googleIdToken;
    delete req.body.idToken;
    return next();
  } catch {
    return reject(res, "Google sign-in could not be verified. Please try again.");
  }
}

export async function verifyFacebookAccessTokenMiddleware(req: Request, res: Response, next: NextFunction) {
  const accessToken = req.body?.facebookAccessToken;
  if (!accessToken) {
    // Bare facebookId/email is only trusted from the web server
    if (hasInternalAuth(req)) return next();
    return rejectUnverified(res);
  }

  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) {
    return res.status(500).json({ success: false, message: "Facebook sign-in is not configured on the server." });
  }

  try {
    // 1. Confirm the token was issued to our app and is still valid
    const debug = await axios.get("https://graph.facebook.com/debug_token", {
      params: { input_token: accessToken, access_token: `${appId}|${appSecret}` },
      timeout: 10000,
    });
    const info = debug.data?.data;
    if (!info?.is_valid || String(info.app_id) !== String(appId)) {
      return reject(res, "Facebook sign-in could not be verified.");
    }

    // 2. Read the user's identity with that token
    const me = await axios.get("https://graph.facebook.com/me", {
      params: { fields: "id,name,email", access_token: accessToken },
      timeout: 10000,
    });
    const profile = me.data;
    if (!profile?.id || String(profile.id) !== String(info.user_id)) {
      return reject(res, "Facebook account details could not be verified.");
    }

    req.body = {
      ...req.body,
      facebookId: String(profile.id),
      email: profile.email
        ? String(profile.email).toLowerCase()
        : req.body.email
          ? String(req.body.email).toLowerCase()
          : null,
      name: profile.name || req.body.name || null,
    };
    delete req.body.facebookAccessToken;
    return next();
  } catch {
    return reject(res, "Facebook sign-in could not be verified. Please try again.");
  }
}
