import { useState, useEffect } from 'react';

/**
 * 범용 디바운스 훅
 * 값이 변경된 후 delay(ms) 동안 추가 변경이 없으면 디바운스된 값을 반환합니다.
 */
export default function useDebounce<T>(value: T, delay: number = 200): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}
