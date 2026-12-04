'use client';

import { useEffect } from 'react';
import { mountLab, type LabOptions } from './lab-scenes';

/** Mounts the homepage interactions on the server-rendered Lab page. */
export default function LabScenes(props: LabOptions) {
  useEffect(() => {
    const root = document.querySelector('.lab') as HTMLElement | null;
    if (!root) return;
    return mountLab(root, props);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
