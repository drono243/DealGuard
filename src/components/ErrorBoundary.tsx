import React from 'react';
import { AlertTriangle, RotateCw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  scope?: 'root' | 'route';
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    // Log error name/message only — avoid logging component stacks, tokens, or PII
    const scope = this.props.scope || 'app';
    console.error(`[DealGuard ErrorBoundary:${scope}]`, error?.name || 'Error', error?.message || 'Unexpected render error');
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false });
    if (this.props.onGoHome) {
      this.props.onGoHome();
      return;
    }
    window.location.assign('/');
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRouteScope = this.props.scope === 'route';

    return (
      <div
        role="alert"
        className={`${
          isRouteScope ? 'min-h-[60vh]' : 'min-h-screen'
        } bg-[var(--bg-page)] text-[var(--text-primary)] flex items-center justify-center p-6`}
      >
        <div className="dg-card w-full max-w-md p-6 sm:p-8 text-center space-y-5">
          <div className="w-11 h-11 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
              Something went wrong
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              We hit an unexpected display error. Your saved deals and account data are safe.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="dg-btn dg-btn-primary w-full sm:w-auto"
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload page</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="dg-btn dg-btn-secondary w-full sm:w-auto"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Go home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
