import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function isThirdPartyExtensionError(reasonOrEvent: unknown, filename?: string): boolean {
  const source = typeof filename === 'string' ? filename : '';
  if (
    source.startsWith('chrome-extension://') ||
    source.startsWith('moz-extension://') ||
    source.startsWith('safari-extension://')
  ) {
    return true;
  }

  const stack =
    typeof reasonOrEvent === 'object' &&
    reasonOrEvent !== null &&
    'stack' in reasonOrEvent &&
    typeof (reasonOrEvent as { stack?: unknown }).stack === 'string'
      ? (reasonOrEvent as { stack: string }).stack
      : '';

  const message =
    typeof reasonOrEvent === 'string'
      ? reasonOrEvent
      : typeof reasonOrEvent === 'object' &&
          reasonOrEvent !== null &&
          'message' in reasonOrEvent &&
          typeof (reasonOrEvent as { message?: unknown }).message === 'string'
        ? (reasonOrEvent as { message: string }).message
        : '';

  return (
    stack.includes('chrome-extension://') ||
    stack.includes('moz-extension://') ||
    stack.includes('safari-extension://') ||
    /failed to connect to metamask/i.test(message)
  );
}

// Isolate BreatheWise from unrelated browser wallet extension injection errors (e.g., MetaMask inpage.js)
window.addEventListener(
  'unhandledrejection',
  (event) => {
    if (isThirdPartyExtensionError(event.reason)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

window.addEventListener(
  'error',
  (event) => {
    if (isThirdPartyExtensionError(event.error ?? event.message, event.filename)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
