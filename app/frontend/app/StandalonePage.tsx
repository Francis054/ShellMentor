/* Login, sign-up and errors: a centred glass card over two blurred blobs,
 * outside the shell, under the kente login bar. */
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import LogoMark from '@/src/components/LogoMark';

export default function StandalonePage({
  title,
  lead,
  children,
  wide,
  xwide,
}: {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  /** The first-run setup wizard. */
  xwide?: boolean;
}) {
  return (
    <Box
      sx={(theme) => ({
        minHeight: '100vh',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: { xs: 2, sm: 3 },
        '&::before': {
          content: '""',
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 6,
          background: `repeating-linear-gradient(90deg, ${theme.palette.dhgh.gh.red} 0 40px, ${theme.palette.dhgh.gh.gold} 40px 64px, ${theme.palette.dhgh.gh.green} 64px 104px, ${theme.palette.dhgh.gh.black} 104px 112px, ${theme.palette.dhgh.gh.gold} 112px 120px)`,
        },
        '& .blob': { position: 'fixed', width: 384, height: 384, borderRadius: '50%', filter: 'blur(50px)', pointerEvents: 'none' },
        '& .blob-1': { top: -96, right: -96, backgroundColor: theme.palette.crystalline['color-standalone-blob1'] },
        '& .blob-2': { bottom: -96, left: -96, backgroundColor: theme.palette.crystalline['color-standalone-blob2'] },
      })}
    >
      <span className="blob blob-1" aria-hidden="true" />
      <span className="blob blob-2" aria-hidden="true" />
      <Card component="main" id="main" tabIndex={-1} sx={{ width: '100%', maxWidth: xwide ? 780 : wide ? 520 : 440, position: 'relative' }}>
        <Box sx={{ p: { xs: 3, sm: 4 }, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <LogoMark size={44} />
            <Box>
              <Typography sx={{ fontSize: 17, fontWeight: 900, letterSpacing: '-0.45px', color: 'text.primary' }}>ShellMentor</Typography>
              <Typography variant="eyebrow" component="div" sx={{ mb: 0 }}>
                Cyber lab · AI mentor
              </Typography>
            </Box>
          </Box>
          <Box>
            <Typography variant="h1" tabIndex={-1} sx={{ fontSize: 26 }}>
              {title}
            </Typography>
            {lead && (
              <Typography component="div" sx={{ mt: 0.5, color: 'text.secondary' }}>
                {lead}
              </Typography>
            )}
          </Box>
          {children}
        </Box>
      </Card>
    </Box>
  );
}
