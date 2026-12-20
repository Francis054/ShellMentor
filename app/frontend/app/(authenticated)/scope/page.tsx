import Button from '@mui/material/Button';
import { Link as RouterLink, useLoaderData } from 'react-router';
import { DwennimmenIcon } from '@/src/components/icons';
import { EmptyState, GlassCard, PageHeader } from '@/src/components/ui';
import type { scopeLoader } from '../../loaders/data';

export default function Scope() {
  const { lab, templates } = useLoaderData<typeof scopeLoader>();
  const template = lab ? templates.find((t) => t.slug === lab.template) : undefined;

  return (
    <div className="screen">
      <PageHeader
        eyebrow="Dwennimmen · strength with humility"
        title="Scope & rules of engagement"
        lead="The scope gate is code, not AI. Anything not listed here is refused, even if you or the co-pilot ask for it."
      />
      <div className="split">
        <GlassCard title="In scope" titleId="scope-in" subtitle={template?.title ?? lab?.template}>
          {lab ? (
            <ul className="scope-list scope-in">
              {lab.scope.map((s) => (
                <li key={s}>{s}</li>
              ))}
              {lab.scope.length === 0 && <li>No scope entries returned for this lab.</li>}
            </ul>
          ) : (
            <EmptyState
              icon={<DwennimmenIcon />}
              title="No lab running"
              action={
                <Button color="primary" component={RouterLink} to="/pentest">
                  Start a lab
                </Button>
              }
            >
              Scope is set per lab. Start one to see what you may test.
            </EmptyState>
          )}
        </GlassCard>
        <GlassCard title="Targets" titleId="scope-targets">
          {lab && lab.targets.length > 0 ? (
            lab.targets.map((t) => (
              <dl className="kv" key={`${t.name}-${t.port}`}>
                <dt>Name</dt>
                <dd>{t.name}</dd>
                <dt>Host</dt>
                <dd>{t.host}</dd>
                <dt>IP</dt>
                <dd>{t.ip}</dd>
                <dt>Port</dt>
                <dd>{t.port}</dd>
                {t.url && (
                  <>
                    <dt>URL</dt>
                    <dd>{t.url}</dd>
                  </>
                )}
              </dl>
            ))
          ) : (
            <EmptyState title="No targets">Targets appear while a lab is running.</EmptyState>
          )}
        </GlassCard>
      </div>
      <div className="split">
        <GlassCard title="Rules of engagement" titleId="scope-rules">
          <dl className="rules">
            <dt>Labs at a time</dt>
            <dd>One per learner</dd>
            <dt>Time limit</dt>
            <dd>60 minutes, then it stops</dd>
            <dt>Network</dt>
            <dd>Internal lab network only</dd>
            <dt>Passive tools</dt>
            <dd>Run straight away</dd>
            <dt>Active tools</dt>
            <dd>One-click approval</dd>
            <dt>Intrusive tools</dt>
            <dd>Approval with a written reason</dd>
            <dt>Audit</dt>
            <dd>Every run and approval is logged</dd>
          </dl>
        </GlassCard>
        <GlassCard title="Out of scope, always" titleId="scope-out">
          <ul className="scope-list scope-out">
            <li>The host machine and its Docker bridge</li>
            <li>The internet (no egress from the lab)</li>
            <li>Other learners' labs</li>
            <li>Any system you do not own or have written permission to test</li>
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}
