/* Error element: loader failures and render errors, inside the shell for
 * pages and as a standalone card when the shell itself could not load. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { isRouteErrorResponse, Link as RouterLink, useRouteError } from 'react-router';
import { ApiError } from '@/src/api/client';
import { GlassCard } from '@/src/components/ui';
import StandalonePage from './StandalonePage';

function describe(error: unknown): { title: string; detail: string } {
  if (error instanceof ApiError) {
    if (error.status === 404) return { title: 'Not found', detail: 'That page or item does not exist.' };
    if (error.status === 0) return { title: 'The server is not reachable', detail: error.detail };
    return { title: 'Something went wrong', detail: error.detail };
  }
  if (isRouteErrorResponse(error)) {
    return { title: error.status === 404 ? 'Not found' : `Error ${error.status}`, detail: error.statusText };
  }
  if (error instanceof Error) return { title: 'Something went wrong', detail: error.message };
  return { title: 'Something went wrong', detail: 'An unexpected error occurred.' };
}

export default function RouteError({ standalone = false }: { standalone?: boolean }) {
  const { title, detail } = describe(useRouteError());
  const body = (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert severity="error">{detail}</Alert>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button color="primary" onClick={() => window.location.reload()}>
          Try again
        </Button>
        <Button variant="outlined" component={RouterLink} to="/">
          Go to the dashboard
        </Button>
      </Box>
    </Box>
  );
  if (standalone) {
    return (
      <StandalonePage title={title}>
        {body}
      </StandalonePage>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h1" tabIndex={-1}>
        {title}
      </Typography>
      <GlassCard>{body}</GlassCard>
    </Box>
  );
}
