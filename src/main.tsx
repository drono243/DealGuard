import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { RouterProvider } from './contexts/RouterContext';
import { AuthProvider } from './contexts/AuthContext';
import { DealsProvider } from './contexts/DealsContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider>
      <AuthProvider>
        <DealsProvider>
          <App />
        </DealsProvider>
      </AuthProvider>
    </RouterProvider>
  </StrictMode>,
);

