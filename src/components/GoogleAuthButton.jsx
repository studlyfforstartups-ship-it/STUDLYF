import React, { useEffect, useRef, useState } from 'react';

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let gsiLoadPromise = null;

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Window unavailable'));
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GSI_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error('Unable to load Google Sign-In. Check your network connection.'));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

function GoogleGLogo() {
  return (
    <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  label = 'Continue with Google',
  disabled = false,
  onCredential,
  onError,
}) {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const gsiOverlayRef = useRef(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const [sdkReady, setSdkReady] = useState(false);

  useEffect(() => {
    if (!clientId) return undefined;
    let active = true;

    loadGoogleIdentityScript()
      .then((google) => {
        if (!active || !google?.accounts?.id || !gsiOverlayRef.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) {
              callbackRef.current?.(response.credential);
            } else {
              onErrorRef.current?.('Google sign-in was cancelled or did not return credentials.');
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        const buttonWidth = Math.max(
          240,
          Math.min(400, gsiOverlayRef.current.parentElement?.offsetWidth || 360)
        );
        gsiOverlayRef.current.innerHTML = '';
        google.accounts.id.renderButton(gsiOverlayRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          width: buttonWidth,
          text: 'continue_with',
        });
        setSdkReady(true);
      })
      .catch((err) => {
        if (active) {
          onErrorRef.current?.(err?.message || 'Unable to initialize Google Sign-In.');
        }
      });

    return () => {
      active = false;
    };
  }, [clientId]);

  const handleFallbackClick = () => {
    if (disabled) return;
    if (!clientId) {
      onError?.(
        'Google Sign-In is not configured. Set VITE_GOOGLE_CLIENT_ID in your environment variables.'
      );
      return;
    }
    if (!sdkReady) {
      onError?.('Google Sign-In is still loading. Please try again in a moment.');
    }
  };

  return (
    <div className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={handleFallbackClick}
        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#DCDCD4] bg-white px-4 py-2.5 text-sm font-semibold text-[#0E1012] transition hover:border-[#0E1012]/40 hover:bg-[#F7F7F3] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <GoogleGLogo />
        <span>{label}</span>
      </button>

      {/* Transparent official GIS button layered on top when configured so popup works across all browsers */}
      {clientId && !disabled && (
        <div
          ref={gsiOverlayRef}
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.001]"
        />
      )}
    </div>
  );
}

export function AuthOrDivider() {
  return (
    <div className="relative my-4 flex items-center" role="separator">
      <div className="flex-grow border-t border-[#DCDCD4]" />
      <span className="mx-3 shrink-0 font-mono text-[11px] font-medium tracking-[0.14em] text-[#6B7280] uppercase">
        OR
      </span>
      <div className="flex-grow border-t border-[#DCDCD4]" />
    </div>
  );
}
