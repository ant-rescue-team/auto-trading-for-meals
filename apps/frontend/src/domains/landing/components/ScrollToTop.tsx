'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function ScrollToTop() {
    const pathname = usePathname();

    useEffect(() => {
        // Force manual scroll restoration
        if (typeof window !== 'undefined') {
            window.history.scrollRestoration = 'manual';

            // Set timeout to ensure it runs after React rendering & Next.js route transitions
            setTimeout(() => {
                window.scrollTo(0, 0);
            }, 100);
        }
    }, [pathname]); // Also re-trigger on route changes

    return null;
}
