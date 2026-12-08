import type { Session } from "react-router";
import { createCookieSessionStorage, redirect } from "react-router";
import invariant from "tiny-invariant";

import type { SessionPayload } from "~/types";

invariant(process.env.SESSION_SECRET, "SESSION_SECRET must be set");

export const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "_session", // use any name you want here
    sameSite: "lax", // this helps with CSRF
    path: "/", // remember to add this so the cookie will work in all routes
    httpOnly: true, // for security reasons, make this cookie http only
    secrets: [process.env.SESSION_SECRET], // replace this with an actual secret
    secure: process.env.NODE_ENV === "production", // enable this in prod only
  },
});

export async function getSession(request: Request) {
  const cookie = request.headers.get("Cookie");
  return await sessionStorage.getSession(cookie);
}

export async function getUser(session: Session<SessionPayload, SessionPayload>) {
  return session.get("user");
}

export async function createSession({
  request,
  session,
  remember = true,
  redirectTo = "/",
}: {
  request: Request;
  session: SessionPayload;
  remember?: boolean;
  redirectTo?: string | null;
}) {
  const s = await getSession(request);
  s.set("user", session.user);

  return redirect(!session.user.picture ? "/settings" : getSafeRedirect(redirectTo), {
    headers: {
      "Set-Cookie": await sessionStorage.commitSession(s, {
        maxAge: remember
          ? 60 * 60 * 24 * 7 // 7 days
          : undefined,
      }),
    },
  });
}

export async function logout(request: Request) {
  const s = await getSession(request);
  return redirect("/", {
    headers: {
      "Set-Cookie": await sessionStorage.destroySession(s),
    },
  });
}

// Keeps a stored destination well under the 4KB cookie limit.
const MAX_REDIRECT_LENGTH = 2048;

export function getSafeRedirect(value: string | null) {
  if (!value?.startsWith("/") || value.length > MAX_REDIRECT_LENGTH) return "/";
  // Resolve against a dummy origin so tricks like "//evil.com", "/\evil.com",
  // or "/.//evil.com" can't send the user to another site.
  const origin = "http://localhost";
  const url = new URL(value, origin);
  if (url.origin !== origin || url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search;
}
