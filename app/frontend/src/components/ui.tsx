/* Small shared building blocks: page header, glass card with the kente tick,
 * badges, the gold button, empty and loading states. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import { styled } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import type { IntelKind, RunStatus, Severity, Tier } from '../api/types';

/* ---------- page header ---------- */

interface PageHeaderProps {
  eyebrow?: ReactNode;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
}

/** Eyebrow, h1 and right-aligned actions. Sets the document title, and moves
 * focus to the h1 after every client-side navigation (not the first load) so
 * a screen reader announces the new page. */
export function PageHeader({ eyebrow, title, lead, actions }: PageHeaderProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const location = useLocation();
  useEffect(() => {
    document.title = `${title} · ShellMentor`;
  }, [title]);
  useEffect(() => {
    // "default" is the key of the first location the app loaded on
    if (location.key === 'default') return;
    ref.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.key, location.pathname]);
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 2 }}>
      <Box sx={{ flex: '1 1 320px', minWidth: 0 }}>
        {eyebrow && <Typography variant="eyebrow">{eyebrow}</Typography>}
        <Typography variant="h1" ref={ref} tabIndex={-1}>
          {title}
        </Typography>
        {lead && (
          <Typography component="div" sx={{ mt: 0.5, fontSize: 15, color: 'text.secondary' }}>
            {lead}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>{actions}</Box>}
    </Box>
  );
}

/* ---------- glass card ---------- */

interface GlassCardProps {
  title?: ReactNode;
  titleId?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  sx?: SxProps<Theme>;
  bodySx?: SxProps<Theme>;
  /** Render children straight into the card, without the padded body. */
  flush?: boolean;
  className?: string;
  component?: 'section' | 'article' | 'div';
}

export function GlassCard({
  title,
  titleId,
  subtitle,
  actions,
  children,
  sx,
  bodySx,
  flush,
  className,
  component = 'section',
}: GlassCardProps) {
  return (
    <Card component={component} className={className} sx={sx} aria-labelledby={title ? titleId : undefined}>
      {title && (
        <Box
          sx={(theme) => ({
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
            p: '20px 24px',
            borderBottom: `1px solid ${theme.palette.crystalline['color-border-subtle']}`,
          })}
        >
          <Box component="span" className="kente-tick" aria-hidden="true" sx={{ flexBasis: '100%' }} />
          <Box sx={{ flex: '1 1 auto', minWidth: 0 }}>
            <Typography variant="h5" component="h2" id={titleId}>
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="subtitle1" component="div">
                {subtitle}
              </Typography>
            )}
          </Box>
          {actions && <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>{actions}</Box>}
        </Box>
      )}
      {flush ? children : <Box sx={[{ p: 3, flex: 1, minWidth: 0 }, ...(Array.isArray(bodySx) ? bodySx : [bodySx])]}>{children}</Box>}
    </Card>
  );
}

/* ---------- buttons ---------- */

/** The gold action: a fill carrying near-black text, never gold text. */
export const GoldButton = styled(Button)(({ theme }) => ({
  backgroundColor: theme.palette.dhgh.gold.bg,
  color: theme.palette.dhgh.gold.text,
  fontWeight: 700,
  '&:hover': { backgroundColor: theme.palette.dhgh.gold.hover, color: theme.palette.dhgh.gold.text },
  '&.Mui-disabled': { backgroundColor: theme.palette.dhgh.gold.bg, color: theme.palette.dhgh.gold.text },
})) as typeof Button;

/* ---------- badges ---------- */

export type Tint = 'mint' | 'amber' | 'slate' | 'locked' | 'red' | 'indigo' | 'purple' | 'critical' | 'high' | 'medium' | 'low' | 'minimal';

export function Badge({ tint, label, size }: { tint: Tint; label: ReactNode; size?: 'small' | 'medium' }) {
  return <Chip data-tint={tint} label={label} size={size} sx={{ alignSelf: 'flex-start', maxWidth: '100%' }} />;
}

const SEVERITY_TINT: Record<string, Tint> = {
  critical: 'critical',
  high: 'high',
  medium: 'medium',
  low: 'low',
  info: 'minimal',
  minimal: 'minimal',
};

export function SeverityBadge({ severity }: { severity: Severity | string | null | undefined }) {
  const key = (severity || 'info').toLowerCase();
  return <Badge tint={SEVERITY_TINT[key] ?? 'slate'} label={key === 'minimal' ? 'info' : key} />;
}

const TIER_TINT: Record<Tier, Tint> = { passive: 'mint', active: 'amber', intrusive: 'red' };

export function TierBadge({ tier }: { tier: Tier }) {
  return <Badge tint={TIER_TINT[tier] ?? 'slate'} label={tier} />;
}

const RUN_STATUS: Record<RunStatus, { tint: Tint; label: string }> = {
  queued: { tint: 'slate', label: 'Queued' },
  needs_approval: { tint: 'amber', label: 'Needs approval' },
  blocked: { tint: 'red', label: 'Blocked' },
  running: { tint: 'indigo', label: 'Running' },
  done: { tint: 'mint', label: 'Done' },
  failed: { tint: 'red', label: 'Failed' },
};

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const s = RUN_STATUS[status] ?? { tint: 'slate' as Tint, label: status };
  return <Badge tint={s.tint} label={s.label} />;
}

/* TLP badges are visual style for the intel kinds: KEV is actively exploited
 * (red), a CVE needs triage (amber), an advisory is guidance (green), news is
 * open (clear). */
const KIND_TLP: Record<IntelKind, { cls: string; label: string }> = {
  kev: { cls: 'tlp-red', label: 'KEV' },
  cve: { cls: 'tlp-amber', label: 'CVE' },
  advisory: { cls: 'tlp-green', label: 'Advisory' },
  news: { cls: 'tlp-clear', label: 'News' },
};

export function KindBadge({ kind }: { kind: IntelKind | string }) {
  const k = KIND_TLP[kind as IntelKind] ?? { cls: 'tlp-clear', label: kind };
  return <span className={`tlp ${k.cls}`}>{k.label}</span>;
}

export function TlpBadge({ level }: { level: 'red' | 'amber' | 'green' | 'clear' }) {
  return <span className={`tlp tlp-${level}`}>TLP:{level.toUpperCase()}</span>;
}

/** A pill saying a panel is sample data, not live. */
export function ExampleBadge({ label = 'Example' }: { label?: string }) {
  return <Badge tint="locked" label={label} />;
}

/* ---------- states ---------- */

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Box
      sx={{
        textAlign: 'center',
        px: 3,
        py: 6,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1,
        color: 'text.disabled',
        '& > svg': { width: 40, height: 40 },
      }}
    >
      {icon}
      <Typography sx={{ fontSize: 16, fontWeight: 700, color: 'text.primary' }}>{title}</Typography>
      {children && <Typography variant="body2" component="div">{children}</Typography>}
      {action && <Box sx={{ mt: 1 }}>{action}</Box>}
    </Box>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <Box role="status" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, py: 6, color: 'text.secondary' }}>
      <CircularProgress size={22} />
      <span>{label}</span>
    </Box>
  );
}
