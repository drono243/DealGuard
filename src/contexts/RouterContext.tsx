import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface RouterContextType {
  path: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextType>({
  path: window.location.pathname || '/',
  navigate: () => {},
});

const normalizePath = (p: string): string => {
  if (!p) return '/';
  const trimmed = p.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
};

const sanitizeInternalRoute = (to: string): string => {
  if (typeof to !== 'string') return '/';
  const trimmed = to.trim();
  // Allow only root-relative paths (not //protocol-relative) or hash anchors
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (trimmed.startsWith('#')) {
    return trimmed;
  }
  return '/';
};

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [path, setPath] = useState<string>(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const handlePopState = () => {
      setPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const safeTo = sanitizeInternalRoute(to);
    const normalizedTo = normalizePath(safeTo);
    if (normalizePath(window.location.pathname) !== normalizedTo) {
      window.history.pushState({}, '', safeTo);
      setPath(normalizedTo);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  return (
    <RouterContext.Provider value={{ path, navigate }}>
      {children}
    </RouterContext.Provider>
  );
};

export const useRouter = () => useContext(RouterContext);

export const Link: React.FC<{
  to: string;
  className?: string;
  children: React.ReactNode;
  id?: string;
  onClick?: () => void;
}> = ({ to, className, children, id, onClick }) => {
  const { navigate } = useRouter();
  const safeHref = sanitizeInternalRoute(to);

  return (
    <a
      id={id}
      href={safeHref}
      className={className}
      onClick={(e) => {
        // Allow ctrl/cmd + click to open in new tab
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault();
          if (onClick) onClick();
          navigate(safeHref);
        }
      }}
    >
      {children}
    </a>
  );
};
