import React from 'react';
import { AuthVerifyPage } from '../components/auth/AuthVerify';

export function SignupVerifyPage({ onAuthSuccess }) {
  return <AuthVerifyPage mode="signup" onAuthSuccess={onAuthSuccess} />;
}
