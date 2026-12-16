export interface RedirectRule {
  from: string;
  to: string;
  status: number;
}
export type PagesResolution = { redirect: string; status: number } | { file: string; status: number };
export function parseRedirects(text: string): RedirectRule[];
export function resolvePagesRequest(path: string, rules: RedirectRule[], exists: (file: string) => boolean): PagesResolution;
