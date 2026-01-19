'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Check for dark mode preference
    const darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches ||
      document.documentElement.classList.contains('dark') ||
      localStorage.getItem('theme') === 'dark';
    setIsDark(darkMode);

    // Log critical error (this catches errors in root layout)
    console.error('Global application error:', {
      digest: error.digest,
      name: error.name,
    });
  }, [error]);

  return (
    <html className={isDark ? 'dark' : ''}>
      <body>
        <div style={{
          display: 'flex',
          minHeight: '100vh',
          width: '100%',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: isDark 
            ? 'linear-gradient(to bottom right, #0f172a, #1e293b, #1c1917)'
            : 'linear-gradient(to bottom right, #f8fafc, #ffffff, #fff7ed)',
          padding: '1rem',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}>
          <div style={{
            textAlign: 'center',
            maxWidth: '600px',
          }}>
            <div style={{
              fontSize: '4rem',
              marginBottom: '1rem',
            }}>⚠️</div>
            
            <h1 style={{
              fontSize: '1.875rem',
              fontWeight: 'bold',
              marginBottom: '1rem',
              color: isDark ? '#f8fafc' : '#0f172a',
            }}>
              Something went wrong
            </h1>
            
            <p style={{
              color: isDark ? '#94a3b8' : '#64748b',
              marginBottom: '2rem',
            }}>
              We encountered a critical error. Our team has been notified and we&apos;re working to fix it.
            </p>

            {error.digest && (
              <div style={{
                background: isDark ? '#1e293b' : '#f1f5f9',
                padding: '0.75rem 1rem',
                borderRadius: '0.5rem',
                marginBottom: '1.5rem',
              }}>
                <p style={{
                  fontSize: '0.75rem',
                  color: isDark ? '#94a3b8' : '#64748b',
                }}>
                  Error Reference: <code>{error.digest}</code>
                </p>
              </div>
            )}
            
            <div style={{
              display: 'flex',
              gap: '1rem',
              justifyContent: 'center',
              flexWrap: 'wrap',
            }}>
              <button
                onClick={reset}
                style={{
                  background: 'linear-gradient(to bottom right, #f97316, #ea580c)',
                  color: 'white',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                }}
              >
                Try Again
              </button>
              
              <Link
                href="/"
                style={{
                  background: isDark ? '#1e293b' : 'white',
                  color: isDark ? '#f8fafc' : '#0f172a',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '0.75rem',
                  border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                  fontWeight: '500',
                  textDecoration: 'none',
                  fontSize: '0.875rem',
                }}
              >
                Go Home
              </Link>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
