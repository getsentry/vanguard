import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Form, redirect } from "react-router";

import Button from "~/components/button";
import Link from "~/components/link";
import { authenticator, getUser } from "~/services/auth.server";
import { getSafeRedirect, getSession, sessionStorage } from "~/services/session.server";

function getRedirectTo(request: Request) {
  return getSafeRedirect(new URL(request.url).searchParams.get("redirectTo"));
}

// Someone who is already signed in (including the preview auto-login user)
// has nothing to do here. getUser also checks that the user still exists, so
// a stale session doesn't bounce between this page and the one that sent it.
async function redirectIfSignedIn(request: Request) {
  if (await getUser(request)) {
    throw redirect(getRedirectTo(request));
  }
}

export async function loader({ request }: LoaderFunctionArgs) {
  await redirectIfSignedIn(request);
  return null;
}

// Remember where the user was headed, then hand off to Google. The 307 keeps
// the POST, and the OAuth strategy saves this session (with redirectTo in it)
// when it stores its state, so the callback can read it back.
export async function action({ request }: ActionFunctionArgs) {
  // Covers a login page that was opened before signing in from another tab.
  await redirectIfSignedIn(request);
  const session = await getSession(request);
  // Drop a stale user, if any. The Google strategy returns a user it finds in
  // the session instead of signing in again, so the click would do nothing.
  session.unset(authenticator.sessionKey);
  session.unset(authenticator.sessionStrategyKey);
  session.set("redirectTo", getRedirectTo(request));
  return redirect("/auth/google", {
    status: 307,
    headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
  });
}

export default function Login() {
  return (
    <div className="max-w-sm mx-auto my-24">
      <div className="flex flex-grow items-center justify-center px-4">
        <h1 className="text-4xl font-serif">Login to Continue</h1>
      </div>

      <div className="min-w-sm mt-8 flex-1">
        <Form method="post" className="flex justify-center">
          <Button mode="primary">
            <svg
              className="-ml-1 mr-2 h-4 w-4"
              aria-hidden="true"
              focusable="false"
              data-prefix="fab"
              data-icon="google"
              role="img"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 488 512"
            >
              <path
                fill="currentColor"
                d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z"
              ></path>
            </svg>
            Sign in with Google
          </Button>
        </Form>
      </div>
      <div className="mt-6 text-center text-xs">
        <Link to="/about">About Vanguard</Link>
      </div>
    </div>
  );
}
