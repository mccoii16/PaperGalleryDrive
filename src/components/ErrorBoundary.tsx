import React from 'react';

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
    console.error('PaperGallery ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F9F8F5] dark:bg-[#121211] px-6">
          <div className="max-w-md w-full border border-[#191919]/10 dark:border-white/10 bg-white dark:bg-[#1A1918] p-8 text-center">
            <p className="text-xs tracking-wide text-[#96918E] mb-2">PaperGallery by Paper Dreams Cebu</p>
            <h1 className="font-editorial text-3xl text-[#191919] dark:text-[#F5F3EF] mb-3">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#6E6A67] dark:text-[#A9A4A0] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#191919] text-[#F9F8F5] dark:bg-[#F5F3EF] dark:text-[#191919] hover:opacity-90 transition-opacity"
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
