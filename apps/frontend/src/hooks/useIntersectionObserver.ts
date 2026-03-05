import { useEffect, useState, useRef, RefObject } from 'react';

export function useIntersectionObserver(
    options: IntersectionObserverInit = { threshold: 0.1, rootMargin: '0px' }
): { ref: RefObject<HTMLElement | null>; isVisible: boolean } {
    const [isVisible, setIsVisible] = useState(false);
    const ref = useRef<HTMLElement | null>(null);

    useEffect(() => {
        const currentRef = ref.current;
        if (!currentRef) return;

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setIsVisible(true);
            } else {
                setIsVisible(false);
            }
        }, options);

        observer.observe(currentRef);

        return () => {
            if (currentRef) observer.unobserve(currentRef);
        };
    }, [options]);

    // return casting is needed as react treats this as RefObject<HTMLDivElement | ...>
    // but the output expects HTMLElement
    return { ref: ref as unknown as RefObject<HTMLElement | null>, isVisible };
}
