import { useEffect, useRef, useState } from 'react';

const TRIGGER = 70;
const MAX = 96;

/**
 * 당겨서 새로고침 (PRD 9장).
 * 스크롤이 맨 위일 때만 동작하고, 70px 이상 당기면 onRefresh 를 호출합니다.
 */
export function usePullToRefresh(onRefresh: () => Promise<void>) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const handler = useRef(onRefresh);
  handler.current = onRefresh;

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || refreshing) return;
      startY.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0) {
        setPull(0);
        return;
      }
      // 고무줄 효과: 당길수록 저항이 커집니다.
      setPull(Math.min(MAX, dy * 0.5));
    };

    const onTouchEnd = async () => {
      if (startY.current === null) return;
      startY.current = null;
      const shouldRefresh = pull >= TRIGGER * 0.5;
      setPull(0);
      if (!shouldRefresh) return;
      setRefreshing(true);
      try {
        await handler.current();
      } finally {
        setRefreshing(false);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [pull, refreshing]);

  return { pull, refreshing };
}
