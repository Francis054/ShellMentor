import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';

/** Shown while the first route's loaders run, and while a lazy layout loads. */
export default function FullPageLoading() {
  return (
    <Box role="status" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <CircularProgress size={24} />
        <span>Loading ShellMentor…</span>
      </Box>
    </Box>
  );
}
