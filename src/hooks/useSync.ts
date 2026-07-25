import { useEffect, useState } from 'react';
import { flushQueue, queueSize, subscribeQueue } from '../lib/offlineQueue';

/**
 * 온라인/오프라인 감지 + 재연결 시 오프라인 큐 자동 전송 (5-4).
 * @param onSynced 큐를 하나 이상 전송한 뒤 호출 — 화면 데이터를 다시 불러오는 데 씁니다.
 */
export function useSync(onSynced: () => void) {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [pending, setPending] = useState(() => queueSize());

  useEffect(() => subscribeQueue(setPending), []);

  useEffect(() => {
    const goOnline = async () => {
      setOnline(true);
      const sent = await flushQueue();
      if (sent > 0) onSynced();
    };
    const goOffline = () => setOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    // 앱을 다시 열었을 때 남아 있던 큐 처리
    if (navigator.onLine) void goOnline();

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
    // onSynced 는 렌더마다 바뀔 수 있어 의존성에서 제외 (최신 참조는 클로저로 충분)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { online, pending };
}
