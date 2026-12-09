import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FFF9F0] dark:bg-[#1C1821] px-6">
          <div className="max-w-md w-full bg-white dark:bg-[#25202C] border border-[#493B54]/15 dark:border-[#BCA9DC]/20 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#302B34] dark:text-[#FFF9F0]">
              Workspace Recovery
            </h2>
            <p className="text-sm text-[#302B34]/80 dark:text-[#E9E1F5]/80">
              HabitForge caught an unexpected interface error. Your habits, goals, and journal entries remain safely stored in local JSON files and browser storage.
            </p>
            <p className="text-xs font-mono text-[#8F3A4B] dark:text-[#F3B0BE] bg-[#F3DCE8]/40 dark:bg-[#492A37]/40 rounded-lg p-3">
              {this.state.message}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleRecover}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[#493B54] text-[#FFF9F0] dark:bg-[#BCA9DC] dark:text-[#1C1821]"
              >
                Recover Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[#493B54]/20 dark:border-[#BCA9DC]/25 text-[#493B54] dark:text-[#E9E1F5]"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
