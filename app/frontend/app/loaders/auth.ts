/* Auth checks run here, in React Router loaders: there is no frontend server. */
import { redirect, type LoaderFunctionArgs } from 'react-router';
import { api, ApiError, ensureCsrf } from '@/src/api/client';
import type { LlmStatus, User } from '@/src/api/types';
import type { SessionData } from '@/src/lib/session';

const isAuthFailure = (err: unknown) => err instanceof ApiError && (err.status === 401 || err.status === 403);

function loginRedirect(request: Request) {
  const url = new URL(request.url);
  const next = url.pathname + url.search;
  // A signed-out visitor to the bare root sees the public home page.
  return redirect(next && next !== '/' ? `/login?next=${encodeURIComponent(next)}` : '/welcome');
}

/** The authenticated branch: the user (or a redirect to /login) and the AI status. */
export async function authLoader({ request }: LoaderFunctionArgs): Promise<SessionData | Response> {
  try {
    await ensureCsrf();
  } catch {
    /* the CSRF cookie only matters for writes; /me answers either way */
  }
  let user: User;
  try {
    user = await api.get<User>('/api/auth/me/', request.signal);
  } catch (err) {
    if (isAuthFailure(err)) throw loginRedirect(request);
    throw err;
  }
  if (user.needs_setup) throw redirect('/setup');
  const llm = await api.get<LlmStatus>('/api/llm/status/', request.signal).catch(() => null);
  return { user, llm };
}

/** /setup: any signed-in user (first run, or changing their AI later). */
export async function setupLoader({ request }: LoaderFunctionArgs): Promise<{ user: User } | Response> {
  await ensureCsrf().catch(() => undefined);
  try {
    return { user: await api.get<User>('/api/auth/me/', request.signal) };
  } catch (err) {
    if (isAuthFailure(err)) throw loginRedirect(request);
    throw err;
  }
}

/** Instructor-only pages: learners are sent to the dashboard. */
export async function requireInstructor(request: Request): Promise<User> {
  try {
    const user = await api.get<User>('/api/auth/me/', request.signal);
    if (!user.is_instructor) throw redirect('/');
    return user;
  } catch (err) {
    if (isAuthFailure(err)) throw loginRedirect(request);
    throw err;
  }
}

export interface InstallState {
  local_edition: boolean;
  needs_install: boolean;
  recommended_model: string;
}

/** Local edition before its first admin exists: every public page leads to /install. */
async function toInstallIfNeeded(signal: AbortSignal) {
  const state = await api.get<InstallState>('/api/auth/install/', signal).catch(() => null);
  if (state?.needs_install) throw redirect('/install');
}

/** /install: the local edition's first run (closed once an admin exists). */
export async function installLoader({ request }: LoaderFunctionArgs): Promise<InstallState | Response> {
  await ensureCsrf().catch(() => undefined);
  const state = await api.get<InstallState>('/api/auth/install/', request.signal);
  if (!state.needs_install) throw redirect('/login');
  return state;
}

/** /welcome: public. Only tells the page whether to offer sign-in or the dashboard. */
export async function landingLoader({ request }: LoaderFunctionArgs): Promise<{ signedIn: boolean }> {
  await toInstallIfNeeded(request.signal);
  try {
    await api.get<User>('/api/auth/me/', request.signal);
    return { signedIn: true };
  } catch {
    return { signedIn: false };
  }
}

/** /login and /signup: a signed-in user goes straight to the app. */
export async function guestLoader({ request }: LoaderFunctionArgs) {
  await ensureCsrf().catch(() => undefined);
  await toInstallIfNeeded(request.signal);
  try {
    await api.get<User>('/api/auth/me/', request.signal);
  } catch {
    return null; // not signed in, or the backend is unreachable: show the form
  }
  const next = new URL(request.url).searchParams.get('next');
  throw redirect(safeNext(next));
}

/** Only same-site paths are allowed as a post-login destination. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  return next;
}
