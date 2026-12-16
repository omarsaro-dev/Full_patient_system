import React from 'react';
import ReactDOM from 'react-dom/client';
import { lazy, Suspense } from 'react';
import PublicApp from './PublicApp';
import './styles.css';
import './public.css';
import './luxury.css';

const AdminApp = lazy(() => import('./App'));

// 'admin' = doctor dashboard only, 'public' = patient site only, unset = both.
const mode = import.meta.env.VITE_APP_MODE;
const showAdmin = mode === 'admin' || (mode !== 'public' && location.pathname.startsWith('/admin'));
if (showAdmin) {
  document.title = 'بسمة | إدارة العيادة';
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex';
  document.head.append(robots);
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{showAdmin ? <Suspense fallback={<div className="app-loading">جارٍ تحميل لوحة العيادة…</div>}><AdminApp /></Suspense> : <PublicApp />}</React.StrictMode>);
