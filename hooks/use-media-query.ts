"use client";

import { useState, useEffect } from "react";

/**
 * Hook to detect if a media query matches.
 * Returns false during SSR to avoid hydration mismatches.
 */
export function useMediaQuery(query: string): boolean {
    const [matches, setMatches] = useState(false);

    useEffect(() => {
        const mediaQuery = window.matchMedia(query);
        
        // Set initial value
        setMatches(mediaQuery.matches);

        // Listen for changes
        const handler = (event: MediaQueryListEvent) => {
            setMatches(event.matches);
        };

        mediaQuery.addEventListener("change", handler);
        return () => mediaQuery.removeEventListener("change", handler);
    }, [query]);

    return matches;
}

/**
 * Hook to detect if viewport is desktop (min-width: 768px).
 * Returns false on mobile/tablet and during SSR.
 */
export function useIsDesktop(): boolean {
    return useMediaQuery("(min-width: 768px)");
}

/**
 * Hook to detect if viewport is mobile (max-width: 767px).
 * Returns false on desktop and during SSR.
 */
export function useIsMobile(): boolean {
    return useMediaQuery("(max-width: 767px)");
}
