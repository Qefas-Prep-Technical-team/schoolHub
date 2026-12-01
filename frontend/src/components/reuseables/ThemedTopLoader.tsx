'use client';

import { Suspense, useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import NextTopLoader, { useTopLoader } from 'nextjs-toploader';

import { useAuthStore } from '@/app/(auth)/login/services/auth-store';

function TopLoaderRouteReset() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const topLoader = useTopLoader();
  const topLoaderRef = useRef(topLoader);
  topLoaderRef.current = topLoader;

  const searchKey = searchParams?.toString() ?? '';

  // Guarantee the top loader completes cleanly once a route transition finishes
  useEffect(() => {
    topLoaderRef.current.done();
  }, [pathname, searchKey]);

  return null;
}

export function ThemedTopLoader() {
  const { userType } = useAuthStore();

  const getLoaderColor = () => {
    switch (userType?.toUpperCase()) {
      case 'TEACHER':
        return '#10b981'; // Emerald 500
      case 'STUDENT':
        return '#8b5cf6'; // Violet 500
      case 'PARENT':
        return '#f59e0b'; // Amber 500
      case 'ADMIN':
      case 'SCHOOL_ADMIN':
        return '#3b82f6'; // Blue 500
      default:
        return '#2563eb'; // Default Blue 600
    }
  };

  const color = getLoaderColor();

  return (
    <>
      <NextTopLoader
        color={color}
        height={4}
        showSpinner={false}
        zIndex={10000}
        shadow={`0 0 10px ${color}, 0 0 5px ${color}`}
      />
      <Suspense fallback={null}>
        <TopLoaderRouteReset />
      </Suspense>
    </>
  );
}
