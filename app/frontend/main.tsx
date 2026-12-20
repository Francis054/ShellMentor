/* Entry point: providers, then the router. */
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import FullPageLoading from './app/FullPageLoading';
import { router } from './app/router';
import './src/styles/dhgh.css';
import { installStyleNonce } from './src/lib/cspStyles';
import { ThemeRoot } from './src/theme/ThemeRoot';

installStyleNonce();

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing from index.html');

createRoot(root).render(
  <StrictMode>
    <ThemeRoot>
      <Suspense fallback={<FullPageLoading />}>
        <RouterProvider router={router} />
      </Suspense>
    </ThemeRoot>
  </StrictMode>,
);
