import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<div className="text-sm text-ink-muted">Dashboard</div>} />
              <Route path="/login" element={<div className="text-sm text-ink-muted">Login</div>} />
              <Route
                path="/register"
                element={<div className="text-sm text-ink-muted">Register</div>}
              />
              <Route
                path="/bookings"
                element={<div className="text-sm text-ink-muted">My Bookings</div>}
              />
              <Route path="/admin" element={<div className="text-sm text-ink-muted">Admin</div>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
