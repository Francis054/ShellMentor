/* Small formatting helpers shared by the pages. */
export const MODULE_LABELS: Record<string, string> = {
  pentest: 'Penetration testing',
  soc: 'SOC · Monitoring',
  intel: 'Threat intelligence',
  grc: 'GRC · Compliance',
  forensics: 'Digital forensics',
  devsecops: 'DevSecOps',
};

export const MODULE_ROUTES: Record<string, string> = {
  pentest: '/pentest',
  soc: '/soc',
  intel: '/intel',
  grc: '/grc',
  forensics: '/forensics',
  devsecops: '/devsecops',
};

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatGb(bytes: number): string {
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

export function percent(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}

export function initials(name: string, email = ''): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function firstName(name: string, email = ''): string {
  return name.trim().split(/\s+/)[0] || email.split('@')[0] || 'friend';
}

/** The first heading (or first non-empty line) of a Markdown document. */
export function headlineOf(md: string): string {
  const lines = md.split('\n').map((l) => l.trim()).filter(Boolean);
  const heading = lines.find((l) => /^#{1,6}\s/.test(l));
  const line = heading ?? lines[0] ?? '';
  return line.replace(/^#{1,6}\s+/, '').replace(/[*_`]/g, '');
}

/** Minutes left until an ISO time, floored at 0; null without a time. */
export function minutesLeft(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.ceil((t - now) / 60000));
}
