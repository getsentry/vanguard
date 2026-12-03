import type { LoaderFunctionArgs } from "react-router";
import { createSession, redirect } from "react-router";
import { authenticator } from "~/services/auth.server";
import { getSafeRedirect, getSession, sessionStorage } from "~/services/session.server";

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await authenticator.authenticate("google", request, { failureRedirect: "/401" });
  const pending = await getSession(request);
  const session = createSession({
    [authenticator.sessionKey]: user,
    [authenticator.sessionStrategyKey]: "google",
  });
  return redirect(getSafeRedirect(pending.get("redirectTo")), {
    headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
  });
}
