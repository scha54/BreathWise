import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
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
    console.error('BreatheWise UI boundary caught error:', error.message);
  }

  handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9F8] flex items-center justify-center p-6">
          <div className="bg-white border border-[#E2E8E5] rounded-xl p-6 max-w-md w-full space-y-3">
            <h1 className="font-display text-lg font-semibold text-[#11221C]">
              Something went wrong displaying this view
            </h1>
            <p className="text-sm text-[#4B5B56] leading-relaxed">
              Your household settings and saved actions remain intact. You can reload the view below.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] transition-colors"
            >
              Reload BreatheWise
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
