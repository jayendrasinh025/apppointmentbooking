'use client';

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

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
    let readable = 'An unexpected application error occurred. Please reload the page.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        readable = parsed.error.includes('permission')
          ? 'You do not have permission to perform this action. Please sign in with an authorized clinic staff account.'
          : 'Unable to complete the database operation right now. Please try again.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9FA] flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full border border-[#D8E1E7] bg-white p-8">
            <div className="flex items-center gap-3 text-[#B91C1C]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-[#182631]">Something went wrong</h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#4E6170]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (typeof window !== 'undefined') window.location.reload();
              }}
              className="mt-6 inline-flex items-center gap-2 bg-[#1F6E73] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#165458] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
