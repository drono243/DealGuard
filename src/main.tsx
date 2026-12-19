import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';
import { RouterProvider } from './contexts/RouterContext';
import { AuthProvider } from './contexts/AuthContext';
import { DealsProvider } from './contexts/DealsContext';
import { SubscriptionProvider } from './contexts/SubscriptionContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary scope="root">
      <ThemeProvider>
        <RouterProvider>
          <AuthProvider>
            <SubscriptionProvider>
              <DealsProvider>
                <App />
              </DealsProvider>
            </SubscriptionProvider>
          </AuthProvider>
        </RouterProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);


