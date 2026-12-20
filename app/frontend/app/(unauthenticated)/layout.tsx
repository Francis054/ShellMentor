import { Suspense } from 'react';
import { Outlet } from 'react-router';
import FullPageLoading from '../FullPageLoading';

/** Public pages render outside the shell; each one is a StandalonePage. */
export default function UnauthenticatedLayout() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Suspense fallback={<FullPageLoading />}>
        <Outlet />
      </Suspense>
    </>
  );
}
