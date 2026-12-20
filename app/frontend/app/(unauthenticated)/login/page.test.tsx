import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ThemeRoot } from '@/src/theme/ThemeRoot';
import LoginPage from './page';

describe('LoginPage', () => {
  it('renders a labelled sign-in form', async () => {
    const router = createMemoryRouter([{ path: '/login', element: <LoginPage /> }], { initialEntries: ['/login'] });
    render(
      <ThemeRoot>
        <RouterProvider router={router} />
      </ThemeRoot>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy();
    expect(screen.getByLabelText(/email/i)).toBeTruthy();
    expect(screen.getByLabelText(/password/i)).toBeTruthy();
    const submit = screen.getByRole('button', { name: /sign in/i }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    expect(screen.getByRole('link', { name: /create an account/i }).getAttribute('href')).toBe('/signup');
  });
});
