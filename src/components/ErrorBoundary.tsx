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
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyText = 'Something went wrong while communicating with Campus Connect.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) {
          friendlyText = parsed.error;
        }
      } catch {
        friendlyText = this.state.message;
      }

      return (
        <main className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-12">
          <div className="w-full border border-[#E5DEC9] bg-white p-8 shadow-md">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
              Campus Connect Notice
            </p>
            <h1 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917]">
              Unable to load this view
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E]">{friendlyText}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-6 cursor-pointer bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
            >
              Try Again
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
