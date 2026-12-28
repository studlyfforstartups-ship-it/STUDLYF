import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
export function AuthShell({ left, children }) {
  return (
    <div className="au-page au-grid">
      <aside className="au-aside">
        <Link to="/" aria-label="Go to STUDLYF home" className="au-logo">
          <img src="/brand/studlyf-logo.png" alt="STUDLYF" />
        </Link>

        <div className="au-brand-content">{left}</div>

        <p className="au-aside-footer">
          © {new Date().getFullYear()} STUDLYF · studlyf.in
        </p>
      </aside>

      <main className="au-main">
        <div className="au-mobile-logo">
          <Link to="/" aria-label="Go to STUDLYF home" className="au-logo">
            <img src="/brand/studlyf-logo.png" alt="STUDLYF" />
          </Link>
        </div>
        <div className="au-panel">{children}</div>
      </main>
    </div>
  );
}

export function AuthError({ message }) {
  if (!message) return null;
  return (
    <div role="alert" className="au-alert au-alert-error">
      {message}
    </div>
  );
}

export function AuthNotice({ message }) {
  if (!message) return null;
  return (
    <div role="status" className="au-alert au-alert-success">
      {message}
    </div>
  );
}

export function AuthButton({ children, busy, disabled, type = 'submit', onClick, className = '' }) {
  return (
    <button
      type={type}
      disabled={busy || disabled}
      onClick={onClick}
      className={`au-btn au-btn-primary ${className}`.trim()}
    >
      {children}
    </button>
  );
}

export function AuthField({ label, id, children, hint }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="au-label">
          {label}
        </label>
      )}
      {children}
      {hint && <p className="au-hint">{hint}</p>}
    </div>
  );
}

export function AuthInput({ id, ...props }) {
  return <input id={id} {...props} className="au-input" />;
}

export function AuthPasswordInput({ id, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="au-password-wrap">
      <input
        id={id}
        {...props}
        type={visible ? 'text' : 'password'}
        className="au-input au-input-password"
      />
      <button
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible((value) => !value)}
        className="au-password-toggle"
      >
        {visible ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
      </button>
    </div>
  );
}

export function AuthDivider() {
  return (
    <div className="au-divider" role="separator">
      or
    </div>
  );
}
