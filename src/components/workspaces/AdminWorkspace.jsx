import React from 'react';
import { AdminPortal } from '../admin/AdminPortal';

/**
 * STUDLYF Admin Portal entry point.
 * Kept as a named export for both /adminportal and /workspace/admin routes.
 */
export function AdminWorkspace({ user, onCloseWorkspace, onSignOut }) {
  return (
    <AdminPortal
      user={user}
      onCloseWorkspace={onCloseWorkspace}
      onSignOut={onSignOut}
    />
  );
}
