import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { MaterialReactTable, useMaterialReactTable, type MRT_ColumnDef } from 'material-react-table';
import { useMemo } from 'react';
import { Link as RouterLink, useLoaderData } from 'react-router';
import type { Finding, Severity } from '@/src/api/types';
import { SankofaIcon } from '@/src/components/icons';
import { EmptyState, GlassCard, PageHeader, SeverityBadge } from '@/src/components/ui';
import { formatDateTime } from '@/src/lib/format';
import type { findingsLoader } from '../../loaders/data';

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

export default function Findings() {
  const { lab, findings } = useLoaderData<typeof findingsLoader>();

  const columns = useMemo<MRT_ColumnDef<Finding>[]>(
    () => [
      {
        accessorKey: 'severity',
        header: 'Severity',
        size: 120,
        Cell: ({ cell }) => <SeverityBadge severity={cell.getValue<Severity>()} />,
        sortingFn: (a, b) => SEVERITY_ORDER[a.original.severity] - SEVERITY_ORDER[b.original.severity],
        filterVariant: 'select',
        filterSelectOptions: ['critical', 'high', 'medium', 'low', 'info'],
      },
      {
        accessorKey: 'title',
        header: 'Finding',
        size: 320,
        Cell: ({ row }) => (
          <Box>
            <Typography component="strong" sx={{ fontWeight: 700, color: 'text.primary', display: 'block' }}>
              {row.original.title}
            </Typography>
            {row.original.detail && (
              <Typography variant="caption" sx={{ display: 'block', whiteSpace: 'pre-wrap' }}>
                {row.original.detail.length > 220 ? `${row.original.detail.slice(0, 220)}…` : row.original.detail}
              </Typography>
            )}
          </Box>
        ),
      },
      { accessorKey: 'cwe', header: 'Class', size: 110, Cell: ({ cell }) => <span className="mono">{cell.getValue<string>() || '—'}</span> },
      { accessorKey: 'adapter', header: 'Found by', size: 120, Cell: ({ cell }) => <span className="mono">{cell.getValue<string>()}</span> },
      { accessorKey: 'created_at', header: 'When', size: 140, Cell: ({ cell }) => formatDateTime(cell.getValue<string>()) },
    ],
    [],
  );

  const table = useMaterialReactTable({
    columns,
    data: findings,
    initialState: { sorting: [{ id: 'severity', desc: false }], density: 'comfortable' },
    enableDensityToggle: false,
    enableFullScreenToggle: false,
    muiTablePaperProps: { elevation: 0, sx: { backgroundColor: 'transparent' } },
    renderEmptyRowsFallback: () => (
      <EmptyState icon={<SankofaIcon />} title="No findings yet">
        Run a scan from the console; confirmed issues appear here.
      </EmptyState>
    ),
  });

  return (
    <div className="screen">
      <PageHeader
        eyebrow="Sankofa · go back and get it"
        title="Findings"
        lead="What your lab scans confirmed. Fix, then go back and retest with the same tool."
        actions={
          <Button variant="outlined" component={RouterLink} to="/pentest">
            Open console
          </Button>
        }
      />
      <GlassCard flush>
        {lab ? (
          <MaterialReactTable table={table} />
        ) : (
          <EmptyState
            icon={<SankofaIcon />}
            title="No lab running"
            action={
              <Button color="primary" component={RouterLink} to="/pentest">
                Start a lab
              </Button>
            }
          >
            Findings belong to a lab. Start one in the penetration testing console.
          </EmptyState>
        )}
      </GlassCard>
    </div>
  );
}
