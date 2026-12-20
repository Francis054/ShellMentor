import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router';
import { SankofaIcon } from '@/src/components/icons';
import { EmptyState, GlassCard, PageHeader } from '@/src/components/ui';

export default function NotFound() {
  return (
    <div className="screen">
      <PageHeader eyebrow="Sankofa · go back and get it" title="Page not found" />
      <GlassCard>
        <EmptyState
          icon={<SankofaIcon />}
          title="Nothing lives at this address"
          action={
            <Button color="primary" component={RouterLink} to="/">
              Back to the dashboard
            </Button>
          }
        >
          The link may be old, or the page may have moved.
        </EmptyState>
      </GlassCard>
    </div>
  );
}
