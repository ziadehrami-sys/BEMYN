'use client';

import { useEffect, useRef } from 'react';
import { mountJourney, type JourneyOptions } from './journey-app';
import { apiAdapter } from './journey-api';

export type JourneyProps = Omit<JourneyOptions, 'adapter'>;

export default function Journey(props: JourneyProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    return mountJourney(ref.current, { ...props, adapter: apiAdapter(props.locale) });
    // The journey owns its own state once mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={ref} className="a-journey" />;
}
