import React from 'react';
import { AuthVerifyPage } from '../components/auth/AuthVerify';

export function LoginVerifyPage({ onAuthSuccess }) {
  return <AuthVerifyPage mode="login" onAuthSuccess={onAuthSuccess} />;
}
