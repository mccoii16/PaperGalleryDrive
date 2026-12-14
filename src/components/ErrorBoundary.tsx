import React from 'react';
import { PiclayaLogo } from './PiclayaLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Piclaya ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9FF] dark:bg-[#101014] px-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E7E5EF] dark:border-white/10 bg-white dark:bg-[#17181E] p-8 text-center">
            <div className="flex justify-center mb-4">
              <PiclayaLogo variant="full" tone="light" size="sm" className="dark:hidden" />
              <PiclayaLogo variant="full" tone="dark" size="sm" className="hidden dark:inline-flex" />
            </div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#111114] dark:text-[#F4F4F8] mb-3">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#626270] dark:text-[#A1A1B2] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#111114] text-white dark:bg-white dark:text-[#111114] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
