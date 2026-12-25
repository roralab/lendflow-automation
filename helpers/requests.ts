import type { Page, Request } from '@playwright/test';

export const SIGN_IN_API = '/api/auth/token';

/** Collects every request the page sends to `path` from now on. */
export function recordRequests(page: Page, path: string): Request[] {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === path) requests.push(request);
  });
  return requests;
}
