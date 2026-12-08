import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { authenticator } from "~/services/auth.server";
import { getSafeRedirect, getSession, sessionStorage } from "~/services/session.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await authenticator.authenticate("google", request, {
    failureRedirect: "/401",
  });
  const redirectTo = (await getSession(request)).get("redirectTo");

  // Start a fresh session so the OAuth state and redirectTo don't linger.
  const session = await sessionStorage.getSession();
  session.set(authenticator.sessionKey, user);
  session.set(authenticator.sessionStrategyKey, "google");
  return redirect(getSafeRedirect(redirectTo), {
    headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
  });
}
