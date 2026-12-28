import React from 'react';
import { StudlyfLogo } from './StudlyfLogo';

export function BrandLogo({ size = 'md', showTag = false }) {
  return <StudlyfLogo size={size} surface="light" showTag={showTag} />;
}
