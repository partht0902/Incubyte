import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminRoute, ProtectedRoute } from '../components/RouteGuards';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';

describe('Frontend Auth & Route Guards', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('LoginPage', () => {
    it('shows validation errors for invalid email and empty password', async () => {
      const user = userEvent.setup();
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      await user.type(screen.getByLabelText(/email/i), 'not-an-email');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
      expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
    });

    it('displays server error message when login fails', async () => {
      const user = userEvent.setup();
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'wrongpass');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    });
  });

  describe('RegisterPage', () => {
    it('shows validation error when password is shorter than 8 characters', async () => {
      const user = userEvent.setup();
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/register']}>
            <Routes>
              <Route path="/register" element={<RegisterPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      await user.type(screen.getByLabelText(/name/i), 'Alice');
      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'short');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    });

    it('navigates to /login after successful registration', async () => {
      const user = userEvent.setup();
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: {
              id: 'u1',
              name: 'Alice',
              email: 'alice@example.com',
              role: 'USER',
              createdAt: '2026-12-12T00:00:00.000Z',
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/register']}>
            <Routes>
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/login" element={<div>Login Destination</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      await user.type(screen.getByLabelText(/name/i), 'Alice');
      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText('Login Destination')).toBeInTheDocument();
      });
    });
  });

  describe('Route guards', () => {
    it('ProtectedRoute redirects unauthenticated users to /login', () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/bookings']}>
            <Routes>
              <Route
                path="/bookings"
                element={
                  <ProtectedRoute>
                    <div>Secret Bookings</div>
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<div>Login Page</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      expect(screen.getByText('Login Page')).toBeInTheDocument();
      expect(screen.queryByText('Secret Bookings')).not.toBeInTheDocument();
    });

    it('AdminRoute redirects USER role to / and allows ADMIN role', () => {
      localStorage.setItem('event_booking_token', 'tok');
      localStorage.setItem(
        'event_booking_user',
        JSON.stringify({
          id: 'u1',
          name: 'Regular',
          email: 'u@test.com',
          role: 'USER',
          createdAt: '2026-12-12T00:00:00.000Z',
        }),
      );

      const { unmount } = render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <div>Admin Panel</div>
                  </AdminRoute>
                }
              />
              <Route path="/" element={<div>Dashboard Home</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      expect(screen.getByText('Dashboard Home')).toBeInTheDocument();
      unmount();

      localStorage.setItem(
        'event_booking_user',
        JSON.stringify({
          id: 'a1',
          name: 'Admin',
          email: 'a@test.com',
          role: 'ADMIN',
          createdAt: '2026-12-12T00:00:00.000Z',
        }),
      );

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <div>Admin Panel</div>
                  </AdminRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      expect(screen.getByText('Admin Panel')).toBeInTheDocument();
    });
  });
});
