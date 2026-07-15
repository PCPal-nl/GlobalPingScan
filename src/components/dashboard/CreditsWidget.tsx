'use client';

import { useState, useEffect } from 'react';
import { Activity } from 'lucide-react';

export function CreditsWidget() {
  const [credits, setCredits] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProfile() {
      try {
        const res = await fetch('/api/profile');
        if (res.ok) {
          const data = await res.json();
          setCredits(data.credits?.remaining ?? null);
        }
      } catch (err) {
        console.error('Failed to fetch credits', err);
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, []);

  return (
    <div className="flex items-center space-x-2 bg-white px-4 py-2 rounded-full border border-gray-200 shadow-sm">
      <Activity className="w-4 h-4 text-green-600" />
      <span className="text-sm font-medium text-gray-700">
        Probe: <span className="text-green-600">Online</span>
      </span>
      <span className="text-gray-300 mx-2">|</span>
      <span className="text-sm font-medium text-gray-700">
        Credits:{' '}
        {loading ? (
          <span className="animate-pulse bg-gray-200 w-8 h-4 inline-block rounded"></span>
        ) : (
          <span className="text-[var(--accent)] font-bold">{credits?.toLocaleString() ?? '???'}</span>
        )}
      </span>
    </div>
  );
}
