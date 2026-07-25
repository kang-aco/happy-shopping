import { lazy, Suspense, useCallback, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';
import OfflineBanner from './components/OfflineBanner';
import ToastHost from './components/ToastHost';
import { PageSkeleton } from './components/Skeleton';
import { useSync } from './hooks/useSync';
import { useListStore } from './store/useListStore';
import { useDetailStore } from './store/useDetailStore';
import { useMetaStore } from './store/useMetaStore';

// 상세 화면은 첫 진입 이후에 필요하므로 분리 로딩 (5-5)
const ListDetailPage = lazy(() => import('./pages/ListDetailPage'));

export default function App() {
  // 오프라인 큐를 모두 보낸 뒤에는 서버 상태로 다시 맞춥니다.
  const handleSynced = useCallback(() => {
    void useListStore.getState().fetchLists();
    void useDetailStore.getState().reload();
    void useMetaStore.getState().refreshFrequent();
  }, []);

  const { online, pending } = useSync(handleSynced);

  useEffect(() => {
    void useMetaStore.getState().load();
  }, []);

  return (
    <BrowserRouter>
      <OfflineBanner online={online} pending={pending} />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/list/:id" element={<ListDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ToastHost />
    </BrowserRouter>
  );
}
