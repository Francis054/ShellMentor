/* The signed-in user and the AI model status, loaded once by the
 * authenticated layout's loader (route id "auth"). */
import { useRouteLoaderData } from 'react-router';
import type { LlmStatus, User } from '../api/types';

export interface SessionData {
  user: User;
  llm: LlmStatus | null;
}

export function useSession(): SessionData {
  const data = useRouteLoaderData('auth') as SessionData | undefined;
  if (!data) throw new Error('useSession must be used under the authenticated layout');
  return data;
}

/** True when the instructor has chosen a default model. */
export function modelChosen(llm: LlmStatus | null): boolean {
  return Boolean(llm?.settings?.default_model);
}
