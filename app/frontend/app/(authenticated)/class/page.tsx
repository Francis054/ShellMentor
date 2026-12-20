/* Instructor: every learner's progress. */
import { MaterialReactTable, useMaterialReactTable, type MRT_ColumnDef } from 'material-react-table';
import { useMemo } from 'react';
import { useLoaderData } from 'react-router';
import type { ClassLearner } from '@/src/api/types';
import { UsersIcon } from '@/src/components/icons';
import { Badge, EmptyState, GlassCard, PageHeader } from '@/src/components/ui';
import { formatDateTime } from '@/src/lib/format';
import type { classLoader } from '../../loaders/data';

const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v)}%`);

export default function ClassPage() {
  const { learners } = useLoaderData<typeof classLoader>();
  const columns = useMemo<MRT_ColumnDef<ClassLearner>[]>(
    () => [
      { accessorKey: 'full_name', header: 'Name', Cell: ({ row }) => <strong>{row.original.full_name || '—'}</strong> },
      { accessorKey: 'email', header: 'Email', Cell: ({ cell }) => <span className="mono">{cell.getValue<string>()}</span> },
      {
        accessorKey: 'level',
        header: 'Level',
        size: 110,
        filterVariant: 'select',
        filterSelectOptions: ['beginner', 'intermediate', 'advanced'],
        Cell: ({ cell }) => {
          const level = cell.getValue<string>();
          return <Badge tint={level === 'advanced' ? 'red' : level === 'intermediate' ? 'amber' : 'mint'} label={level} />;
        },
      },
      { accessorKey: 'lessons_completed', header: 'Lessons', size: 100 },
      { accessorKey: 'quiz_average', header: 'Quiz avg', size: 100, Cell: ({ cell }) => pct(cell.getValue<number | null>()) },
      { accessorKey: 'practice_average', header: 'Practice avg', size: 110, Cell: ({ cell }) => pct(cell.getValue<number | null>()) },
      { accessorKey: 'last_active', header: 'Last active', size: 140, Cell: ({ cell }) => formatDateTime(cell.getValue<string | null>()) },
    ],
    [],
  );
  const table = useMaterialReactTable({
    columns,
    data: learners,
    enableDensityToggle: false,
    enableFullScreenToggle: false,
    initialState: { sorting: [{ id: 'last_active', desc: true }] },
    muiTablePaperProps: { elevation: 0, sx: { backgroundColor: 'transparent' } },
    renderEmptyRowsFallback: () => (
      <EmptyState icon={<UsersIcon />} title="No learners yet">
        Learners appear here once they sign up.
      </EmptyState>
    ),
  });
  return (
    <div className="screen">
      <PageHeader eyebrow="Instructor" title="Class" lead={`${learners.length} learner${learners.length === 1 ? '' : 's'}.`} />
      <GlassCard flush>
        <MaterialReactTable table={table} />
      </GlassCard>
    </div>
  );
}
