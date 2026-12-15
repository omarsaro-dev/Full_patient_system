import React from 'react';
import ReactDOM from 'react-dom/client';
import { lazy, Suspense } from 'react';
import PublicApp from './PublicApp';
import './styles.css';
import './public.css';
import './luxury.css';

const AdminApp = lazy(() => import('./App'));

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{location.pathname.startsWith('/admin') ? <Suspense fallback={<div className="app-loading">جارٍ تحميل لوحة العيادة…</div>}><AdminApp /></Suspense> : <PublicApp />}</React.StrictMode>);
