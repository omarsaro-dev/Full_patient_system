import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { LayoutDashboard, Users, CalendarDays, Stethoscope, ClipboardList, Search, Plus, ChevronLeft, Clock3, LogOut, Menu, X, Pencil, Trash2, RefreshCw, CircleCheck, Sparkles, Phone, ShieldCheck, Check, AlertCircle, LoaderCircle, FileHeart, CalendarCheck2, SlidersHorizontal, UserRound, Activity, HeartPulse } from 'lucide-react';
import { Brand, Tooth, DentalArt } from './components/Brand';
import Modal from './components/Modal';
import RecordForm, { entityNames } from './components/RecordForm';
import Login from './components/Login';
import { supabase } from './lib/supabase';
import { fetchData, saveRecord, deleteRecord } from './lib/repository';
import { emptyData, today, dateLabel, timeLabel, friendlyError, type Data, type Table, type Row, type Appointment, type Patient } from './lib/model';
import { demoData } from './lib/demo';

type Page = 'dashboard' | Table;
const nav = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { id: 'patients', label: 'المرضى', icon: Users },
  { id: 'appointments', label: 'المواعيد', icon: CalendarDays },
  { id: 'services', label: 'الخدمات', icon: Stethoscope },
  { id: 'visits', label: 'سجل الزيارات', icon: ClipboardList },
] as const;
const number = (v: number) => new Intl.NumberFormat('ar-EG').format(v);
const price = (v: number) => new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(v);
function initialPage(): Page { const hash = location.hash.slice(1); return nav.some(n => n.id === hash) ? hash as Page : 'dashboard'; }
function Avatar({ name, index = 0 }: { name: string; index?: number }) { return <span className={`avatar avatar-${index % 4}`}>{name.trim().split(' ').slice(0, 2).map(n => n[0]).join('')}</span>; }
function Status({ value }: { value: string }) { return <span className={`status ${value}`}><span />{value === 'completed' ? 'مكتمل' : value === 'cancelled' ? 'ملغي' : value === 'confirmed' ? 'مؤكد' : value}</span>; }
function Empty({ title = 'لا توجد نتائج', text = 'أضف سجلًا جديدًا للبدء، أو جرّب تغيير البحث.' }: { title?: string; text?: string }) { return <div className="empty"><ClipboardList size={32} /><h3>{title}</h3><p>{text}</p></div>; }

export default function App() {
  const [user, setUser] = useState<User | null>(null), [authLoading, setAuthLoading] = useState(true), [demo, setDemo] = useState(false);
  const [access, setAccess] = useState<{ userId: string; allowed: boolean; error?: string } | null>(null), [accessRetry, setAccessRetry] = useState(0);
  const [data, setData] = useState<Data>(emptyData), [loading, setLoading] = useState(false), [loadError, setLoadError] = useState('');
  const [page, setPage] = useState<Page>(initialPage), [mobile, setMobile] = useState(false), [search, setSearch] = useState(''), [filter, setFilter] = useState('');
  const [selectedDate, setSelectedDate] = useState(''), [patientId, setPatientId] = useState('');
  const [editor, setEditor] = useState<{ table: Table; row?: Row; patientId?: string } | null>(null);
  const [deleting, setDeleting] = useState<{ table: Table; row: Row } | null>(null), [deleteBusy, setDeleteBusy] = useState(false), [deleteError, setDeleteError] = useState('');
  const [account, setAccount] = useState(false), [toast, setToast] = useState('');
  const generation = useRef(0);
  const hasAccess = Boolean(user && access?.userId === user.id && access.allowed);
  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { if (active) { setUser(session?.user || null); setAuthLoading(false); } });
    supabase.auth.getSession().then(({ data: session, error }) => { if (active) { if (error) setToast(friendlyError(error)); setUser(session.session?.user || null); setAuthLoading(false); } }).catch(err => { if (active) { setToast(friendlyError(err)); setAuthLoading(false); } });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!user || demo || !supabase) return;
    let active = true;
    setAccess(null);
    supabase.rpc('is_clinic_admin').then(({ data: allowed, error }) => {
      if (active) setAccess({ userId: user.id, allowed: !error && allowed === true, error: error ? 'تعذر التحقق من صلاحيات الحساب. تأكد من اكتمال إعداد صلاحيات فريق العيادة.' : undefined });
    }, () => { if (active) setAccess({ userId: user.id, allowed: false, error: 'تعذر الاتصال للتحقق من صلاحيات الحساب. حاول مرة أخرى.' }); });
    return () => { active = false; };
  }, [user?.id, demo, accessRetry]);
  useEffect(() => { function onHash() { setPage(initialPage()); setSearch(''); setFilter(''); } addEventListener('hashchange', onHash); return () => removeEventListener('hashchange', onHash); }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); }, [toast]);
  const refresh = useCallback(async () => {
    if (demo || !user || !hasAccess) return;
    const version = ++generation.current;
    setLoading(true); setLoadError('');
    try { const result = await fetchData(); if (version === generation.current) setData(result); }
    catch (err) { if (version === generation.current) setLoadError(friendlyError(err)); }
    finally { if (version === generation.current) setLoading(false); }
  }, [demo, user?.id, hasAccess]);
  useEffect(() => {
    generation.current++; setData(demo ? demoData() : emptyData); setLoadError('');
    if (!demo && user && hasAccess) void refresh();
    return () => { generation.current++; };
  }, [demo, user?.id, hasAccess, refresh]);
  useEffect(() => {
    if (demo || !hasAccess) return;
    let lastRefresh = 0;
    const update = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastRefresh < 5000) return;
      lastRefresh = Date.now();
      void refresh();
    };
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    const timer = window.setInterval(update, 30000);
    return () => { window.removeEventListener('focus', update); document.removeEventListener('visibilitychange', update); clearInterval(timer); };
  }, [demo, hasAccess, refresh]);
  useEffect(() => { if (!user && !demo) { setEditor(null); setDeleting(null); setAccount(false); setSearch(''); } }, [user, demo]);
  function go(next: Page) { location.hash = next; setPage(next); setSearch(''); setFilter(''); setMobile(false); }
  async function save(table: Table, values: Record<string, unknown>, id?: string) {
    const row = demo ? { ...values, id: id || crypto.randomUUID(), created_at: id ? data[table].find(r => r.id === id)?.created_at : new Date().toISOString() } as Row : await saveRecord(table, values, id);
    setData(previous => ({ ...previous, [table]: id ? previous[table].map(r => r.id === id ? row : r) : [row, ...previous[table]] }));
    setToast('تم حفظ البيانات بنجاح');
  }
  async function remove() {
    if (!deleting) return; setDeleteBusy(true); setDeleteError('');
    try {
      const { table, row } = deleting;
      if (demo) {
        if (table === 'patients' && (data.appointments.some(a => a.patient_id === row.id) || data.visits.some(v => v.patient_id === row.id))) throw new Error('للمريض مواعيد أو زيارات مرتبطة. احتفظ بملفه أو احذف السجلات المرتبطة أولًا.');
        if (table === 'services' && data.appointments.some(a => a.service_id === row.id)) throw new Error('الخدمة مرتبطة بمواعيد مسجلة. عدّل الخدمة في المواعيد المرتبطة أولًا.');
      } else await deleteRecord(table, row.id);
      setData(previous => ({ ...previous, [table]: previous[table].filter(r => r.id !== row.id) })); setDeleting(null); setToast('تم حذف السجل بنجاح');
    } catch (err) { setDeleteError(friendlyError(err)); } finally { setDeleteBusy(false); }
  }
  async function logout() {
    if (demo) { setDemo(false); go('dashboard'); return; }
    if (supabase) { const { error } = await supabase.auth.signOut(); if (error) { setToast(friendlyError(error)); return; } }
    setData(emptyData); setUser(null); go('dashboard');
  }
  const patientById = (id: string) => data.patients.find(p => p.id === id);
  const serviceById = (id: string | null) => data.services.find(s => s.id === id);
  const activeDay = today();
  const todays = data.appointments.filter(a => a.appointment_date === activeDay).sort((a, b) => a.appointment_time.localeCompare(b.appointment_time));
  const completed = todays.filter(a => a.status === 'completed').length;
  const activeAppointments = todays.filter(a => a.status !== 'cancelled');
  const query = search.toLocaleLowerCase('ar');
  const filteredPatients = data.patients.filter(p => `${p.full_name} ${p.phone} ${p.address || ''}`.toLocaleLowerCase('ar').includes(query));
  const filteredAppointments = data.appointments.filter(a => (!selectedDate || a.appointment_date === selectedDate) && (!filter || a.status === filter) && `${patientById(a.patient_id)?.full_name || ''} ${a.patient_phone || ''} ${serviceById(a.service_id)?.name || ''}`.toLocaleLowerCase('ar').includes(query)).sort((a,b) => a.appointment_date.localeCompare(b.appointment_date) || a.appointment_time.localeCompare(b.appointment_time));
  const upcomingAppointments = data.appointments.filter(a => a.status === 'confirmed' && a.appointment_date > activeDay).sort((a,b) => a.appointment_date.localeCompare(b.appointment_date) || a.appointment_time.localeCompare(b.appointment_time));
  const filteredServices = data.services.filter(s => s.name.toLocaleLowerCase('ar').includes(query));
  const currentPatient = patientById(patientId);
  const patientAppointments = data.appointments.filter(a => a.patient_id === patientId).sort((a, b) => b.appointment_date.localeCompare(a.appointment_date) || a.appointment_time.localeCompare(b.appointment_time));
  const filteredVisits = data.visits.filter(v => (!patientId || v.patient_id === patientId) && `${patientById(v.patient_id)?.full_name || ''} ${v.diagnosis} ${v.treatment}`.toLocaleLowerCase('ar').includes(query)).sort((a, b) => b.visit_date.localeCompare(a.visit_date) || b.created_at.localeCompare(a.created_at));
  const actions = (table: Table, row: Row) => <div className="row-actions"><button className="icon-button" title="تعديل" aria-label={`تعديل ${entityNames[table]}`} onClick={() => setEditor({ table, row })}><Pencil size={16} /></button><button className="icon-button danger" title="حذف" aria-label={`حذف ${entityNames[table]}`} onClick={() => { setDeleting({ table, row }); setDeleteError(''); }}><Trash2 size={16} /></button></div>;
  function appointmentTable(rows: Appointment[], compact = false) {
    return rows.length ? <div className="table-scroll"><table><thead><tr><th>المريض</th><th>نوع الحجز / الخدمة</th><th>الموعد</th><th>الحالة</th><th>{compact ? 'التفاصيل' : 'الإجراءات'}</th></tr></thead><tbody>{rows.map((a, i) => { const p = patientById(a.patient_id); return <tr key={a.id}><td><div className="patient-cell"><Avatar name={p?.full_name || 'مريض'} index={i} /><div><strong>{p?.full_name || 'مريض غير متاح'}</strong><small dir="ltr">{p?.phone || a.patient_phone}</small></div></div></td><td>{serviceById(a.service_id)?.name || 'غير محددة'}</td><td><span className="time-cell"><Clock3 size={15} />{timeLabel(a.appointment_time)}</span><small className="booking-date">{dateLabel(a.appointment_date)}</small></td><td><Status value={a.status} /></td><td>{compact ? <button className="icon-button" aria-label={`تفاصيل موعد ${p?.full_name}`} onClick={() => setEditor({ table: 'appointments', row: a })}><ChevronLeft size={19} /></button> : actions('appointments', a)}</td></tr>; })}</tbody></table></div> : <Empty title="لا توجد مواعيد" text="يوم هادئ حتى الآن. أضف موعدًا جديدًا لتنظيم جدول العيادة." />;
  }
  if (authLoading) return <div className="app-loading"><Brand /><LoaderCircle className="spin" /><p>جارٍ تجهيز مساحة العيادة…</p></div>;
  if (!user && !demo) return <Login onDemo={() => { setDemo(true); go('dashboard'); }} />;
  if (!demo && !hasAccess) return <div className="app-loading"><Brand />{!access || access.userId !== user?.id ? <><LoaderCircle className="spin" /><p>جارٍ التحقق من صلاحيات الحساب…</p></> : <div className="access-card"><ShieldCheck size={35} /><h2>الدخول مخصص لفريق العيادة</h2><p>{access.error || 'هذا الحساب غير مضاف إلى فريق العيادة. اطلب من مدير العيادة منحك صلاحية الوصول.'}</p><div><button className="button primary" onClick={() => { setAccess(null); setAccessRetry(n => n + 1); }}>إعادة التحقق</button><button className="button secondary" onClick={() => void logout()}>تسجيل الخروج</button></div></div>}</div>;
  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>انتقل للمحتوى</a>
    {mobile && <div className="sidebar-shade" onClick={() => setMobile(false)} />}
    <aside className={`sidebar ${mobile ? 'is-open' : ''}`}><div className="sidebar-brand"><Brand /><button className="icon-button mobile-close" aria-label="إغلاق القائمة" onClick={() => setMobile(false)}><X size={20} /></button></div><div className="workspace-label">مساحة العيادة</div><nav aria-label="القائمة الرئيسية">{nav.map(n => <a href={`#${n.id}`} key={n.id} className={`nav-item ${page === n.id ? 'active' : ''}`} onClick={e => { e.preventDefault(); go(n.id); }} aria-current={page === n.id ? 'page' : undefined}><n.icon size={21} strokeWidth={1.7} /><span>{n.label}</span>{n.id === 'appointments' && activeAppointments.length > 0 && <span className="nav-count">{number(activeAppointments.length)}</span>}</a>)}</nav><div className="sidebar-bottom"><div className="care-note"><span className="care-icon"><HeartPulse size={23} /></span><strong>ابتسامتهم تبدأ من هنا</strong><p>كل تفصيلة صغيرة تصنع<br />فرقًا في رحلة العناية.</p><span className="care-line" /></div><div className="sidebar-security"><ShieldCheck size={16} /><span>{demo ? 'نسخة تجريبية · بيانات وهمية' : 'مساحة آمنة لفريق العيادة'}</span></div><button className="logout" onClick={() => void logout()}><LogOut size={19} />{demo ? 'إنهاء التجربة' : 'تسجيل الخروج'}</button></div></aside>
    <div className="main-shell"><header className="topbar"><div className="topbar-start"><button className="icon-button mobile-menu" onClick={() => setMobile(true)} aria-label="فتح القائمة"><Menu size={22} /></button><span className="topbar-title">عيادة بسمة للأسنان</span><span className="topbar-separator" /><span className="topbar-subtitle">{nav.find(n => n.id === page)?.label}</span></div><div className="topbar-end"><span className="topbar-date"><CalendarDays size={17} />{dateLabel(activeDay, { weekday: 'long', day: 'numeric', month: 'long' })}</span><button className="icon-button refresh" disabled={loading} onClick={() => demo ? setToast('النسخة التجريبية محدّثة. بياناتها لا تُرسل إلى الخادم.') : void refresh()} aria-label="تحديث البيانات"><RefreshCw size={18} className={loading ? 'spin' : ''} /></button><span className="topbar-separator" /><button className="profile-button" onClick={() => setAccount(true)} aria-label="حساب العيادة"><span className="profile-avatar"><UserRound size={20} /></span><div><strong>{demo ? 'الطبيب التجريبي' : 'حساب الطبيب'}</strong><small>إدارة العيادة</small></div></button></div></header>
    {demo && <div className="demo-banner"><Sparkles size={15} /><span>أنت في النسخة التجريبية. يمكنك تجربة جميع الميزات ببيانات وهمية مؤقتة.</span><button onClick={() => void logout()}>تسجيل الدخول</button></div>}
    <main id="main-content" className="content" tabIndex={-1}>
    {loadError && <div className="load-error" role="alert"><AlertCircle size={20} /><div><strong>تعذر تحميل بيانات العيادة</strong><p>{loadError}</p></div><button className="button secondary" onClick={() => void refresh()}>إعادة المحاولة</button></div>}
    {loading && <div className="loading-bar" role="status"><LoaderCircle className="spin" size={16} /> جارٍ تحميل بيانات العيادة…</div>}
    {page === 'dashboard' ? <>
      <div className="page-heading"><div><div className="eyebrow dashboard-eyebrow"><span /> يوم جديد، ابتسامات جديدة</div><h1>نظرة على عيادتك<span className="heading-dot">.</span></h1><p>كل ما تحتاج لمتابعة يومك، في مكان واحد.</p></div><button className="button primary" onClick={() => setEditor({ table: 'appointments' })}><Plus size={19} />حجز موعد جديد</button></div>
      <section className="welcome-card"><div className="welcome-text"><span className="welcome-kicker">أهلًا بك في بسمة</span><h2>اهتم بابتساماتهم،<br /><span>واترك لنا تنظيم يومك.</span></h2><p>مواعيد مرتّبة، وملفات في متناول يدك.<br />مساحة أبسط لتقديم عناية أفضل.</p><button className="welcome-link" onClick={() => { setSelectedDate(activeDay); go('appointments'); }}>استعرض مواعيد اليوم <ChevronLeft size={17} /></button></div><DentalArt /><div className="hero-tag"><span><Check size={14} /></span> كل التفاصيل، في مكان واحد</div></section>
      <section className="stats-grid" aria-label="إحصائيات العيادة">
        {[{ label: 'إجمالي المرضى', value: data.patients.length, icon: Users, cls: 'green', note: 'ملف مريض في عيادتك', target: 'patients' }, { label: 'مواعيد اليوم', value: activeAppointments.length, icon: CalendarDays, cls: 'blue', note: `${number(todays.filter(a => a.status === 'confirmed').length)} مواعيد قادمة اليوم`, target: 'appointments' }, { label: 'الخدمات المتاحة', value: data.services.length, icon: Tooth, cls: 'purple', note: 'عناية متكاملة لابتسامة صحية', target: 'services' }, { label: 'زيارات مكتملة اليوم', value: completed, icon: CircleCheck, cls: 'orange', note: 'بناءً على حالة المواعيد', target: 'visits' }].map(s => <button className="stat-card" key={s.label} onClick={() => { if (s.target === 'appointments') setSelectedDate(activeDay); go(s.target as Page); }}><div className="stat-top"><span>{s.label}</span><span className={`stat-icon ${s.cls}`}><s.icon size={23} /></span></div><strong className="stat-value">{loading ? '—' : number(s.value)}</strong><div className="stat-note">{s.note}<ChevronLeft size={14} /></div></button>)}
      </section>
      <div className="dashboard-grid"><section className="panel appointments-panel"><div className="panel-heading"><div><h2>مواعيد اليوم <span className="count-pill">{number(todays.length)}</span></h2><p>{dateLabel(activeDay, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div><button className="text-button" onClick={() => { setSelectedDate(activeDay); go('appointments'); }}>عرض الكل <ChevronLeft size={15} /></button></div>{appointmentTable(todays.slice(0, 5), true)}{todays.length > 5 && <button className="table-footer" onClick={() => { setSelectedDate(activeDay); go('appointments'); }}>عرض جميع مواعيد اليوم <ChevronLeft size={15} /></button>}</section>
      <div className="dashboard-side"><section className="panel quick-panel"><div className="panel-heading"><h2>وصول سريع</h2><span className="subtle-icon"><Sparkles size={18} /></span></div><p className="quick-description">خطوة صغيرة، يوم أكثر تنظيمًا.</p>{[{ table: 'patients', title: 'إضافة مريض', text: 'ابدأ رحلة عناية جديدة', icon: Users, cls: 'green' }, { table: 'appointments', title: 'حجز موعد', text: 'نظّم جدول العيادة', icon: CalendarCheck2, cls: 'blue' }, { table: 'visits', title: 'تسجيل زيارة', text: 'وثّق التشخيص والعلاج', icon: FileHeart, cls: 'purple' }].map(q => <button className="quick-action" key={q.table} onClick={() => setEditor({ table: q.table as Table })}><span className={`stat-icon ${q.cls}`}><q.icon size={20} /></span><span><strong>{q.title}</strong><small>{q.text}</small></span><Plus size={17} /></button>)}</section><section className="daily-progress"><div className="progress-title"><span className="progress-icon"><Activity size={19} /></span><strong>إنجاز اليوم</strong><span>{number(activeAppointments.length ? Math.round(completed / activeAppointments.length * 100) : 0)}٪</span></div><div className="progress-track"><span style={{ width: `${activeAppointments.length ? completed / activeAppointments.length * 100 : 0}%` }} /></div><p>تم إكمال {number(completed)} من {number(activeAppointments.length)} مواعيد. كل ابتسامة تفرق.</p></section></div></div>
      {upcomingAppointments.length > 0 && <section className="panel recent-panel" aria-label="الحجوزات القادمة"><div className="panel-heading"><div><h2>الحجوزات القادمة</h2><p>مواعيد مؤكدة للأيام التالية، وتظهر بعد تحديث بيانات العيادة.</p></div><button className="text-button" onClick={() => {setSelectedDate(''); go('appointments');}}>عرض جميع المواعيد <ChevronLeft size={15}/></button></div>{appointmentTable(upcomingAppointments.slice(0,5), true)}</section>}
      <section className="panel recent-panel"><div className="panel-heading"><div><h2>أحدث المرضى</h2><p>بداية جديدة لابتسامة صحية</p></div><button className="text-button" onClick={() => go('patients')}>جميع المرضى <ChevronLeft size={15} /></button></div>{data.patients.length ? <div className="recent-patients">{data.patients.slice(0, 4).map((p, i) => <button key={p.id} onClick={() => { setPatientId(p.id); go('visits'); }}><Avatar name={p.full_name} index={i} /><span><strong>{p.full_name}</strong><small dir="ltr">{p.phone}</small></span><ChevronLeft size={16} /></button>)}</div> : <Empty title="مرحبًا بأول مريض" text="أضف ملفات المرضى لتظهر هنا." />}</section>
    </> : <>
      <div className="page-heading"><div><div className="eyebrow">مساحة عيادتك، بكل تفاصيلها</div><h1>{nav.find(n => n.id === page)?.label}<span className="heading-dot">.</span></h1><p>{page === 'patients' ? 'كل مريض له حكاية. احتفظ بتفاصيلها هنا.' : page === 'appointments' ? 'جدول واضح ليوم أكثر راحة وتنظيمًا.' : page === 'services' ? 'خدمات عيادتك وأسعارها، في مكان واحد.' : 'تابع رحلة العلاج، من أول زيارة وحتى اكتمال الابتسامة.'}</p></div><button className="button primary" onClick={() => setEditor({ table: page, patientId: page === 'visits' ? patientId : undefined })}><Plus size={19} />{page === 'appointments' ? 'حجز موعد جديد' : `إضافة ${entityNames[page]}`}</button></div>
      <section className="panel management-panel"><div className="filter-bar"><div className="search-box"><Search size={19} /><input aria-label="بحث" value={search} onChange={e => setSearch(e.target.value)} placeholder={page === 'patients' ? 'ابحث بالاسم أو رقم الهاتف…' : page === 'services' ? 'ابحث عن خدمة…' : page === 'visits' ? 'ابحث في التشخيص والعلاج أو اسم المريض…' : 'ابحث عن مريض أو خدمة…'} />{search && <button className="icon-button" onClick={() => setSearch('')} aria-label="مسح البحث"><X size={16} /></button>}</div><div className="filters">{page === 'appointments' && <><input aria-label="تاريخ المواعيد" type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} /><button className="button secondary" onClick={() => setSelectedDate(activeDay)}>اليوم</button><button className="button secondary" onClick={() => setSelectedDate('')}>كل التواريخ</button><label className="filter-select"><SlidersHorizontal size={17} /><select aria-label="حالة الموعد" value={filter} onChange={e => setFilter(e.target.value)}><option value="">كل الحالات</option><option value="confirmed">مؤكد</option><option value="completed">مكتمل</option><option value="cancelled">ملغي</option></select></label></>}{page === 'visits' && <select aria-label="اختر المريض لعرض سجل الزيارات" value={patientId} onChange={e => setPatientId(e.target.value)}><option value="">جميع المرضى</option>{data.patients.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select>}{page === 'patients' && <span className="results-label">{number(filteredPatients.length)} مريض</span>}{page === 'services' && <span className="results-label">{number(filteredServices.length)} خدمة</span>}</div></div>
      {page === 'patients' && (filteredPatients.length ? <div className="table-scroll"><table><thead><tr><th>المريض</th><th>رقم الهاتف</th><th>تاريخ الميلاد</th><th>العنوان</th><th>السجل الطبي</th><th>الإجراءات</th></tr></thead><tbody>{filteredPatients.map((p, i) => <tr key={p.id}><td><div className="patient-cell"><Avatar name={p.full_name} index={i} /><strong>{p.full_name}</strong></div></td><td><a className="phone-link" dir="ltr" href={`tel:${p.phone}`}>{p.phone}</a></td><td>{p.birth_date ? dateLabel(p.birth_date) : '—'}</td><td className="truncate-cell">{p.address || '—'}</td><td><button className="text-button" onClick={() => { setPatientId(p.id); go('visits'); }}><FileHeart size={16} />عرض الملف</button></td><td>{actions('patients', p)}</td></tr>)}</tbody></table></div> : <Empty />)}
      {page === 'appointments' && <><div className="date-summary"><span><CalendarDays size={18} />{selectedDate ? dateLabel(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'جميع المواعيد'}</span><strong>{number(filteredAppointments.length)} موعد</strong></div>{appointmentTable(filteredAppointments)}</>}
      {page === 'services' && (filteredServices.length ? <div className="service-grid">{filteredServices.map((s, i) => <article className="service-card" key={s.id}><div className="service-top"><span className={`service-icon avatar-${i % 4}`}><Tooth /></span>{actions('services', s)}</div><h2>{s.name}</h2><div className="service-price">{price(s.price)} <small>ج.م</small></div><div className="service-card-footer"><ShieldCheck size={16} /> عناية تستحق الابتسامة</div></article>)}</div> : <Empty />)}
      {page === 'visits' && <div className="visits-layout">{currentPatient && <PatientSummary patient={currentPatient} count={data.visits.filter(v => v.patient_id === patientId).length} onEdit={() => setEditor({ table: 'patients', row: currentPatient })} />}<div className="visits-list">{currentPatient && <section className="panel patient-bookings" aria-label="حجوزات المريض"><div className="panel-heading"><div><h2>الحجوزات ونوع الخدمة</h2><p>مواعيد المريض والخدمات المحجوزة، بما فيها الحجوزات التي لم تُسجّل لها زيارة بعد.</p></div><button className="text-button" onClick={() => setEditor({ table: 'appointments', patientId })}><Plus size={16} />حجز موعد</button></div>{patientAppointments.length ? appointmentTable(patientAppointments) : <Empty title="لا توجد حجوزات مسجلة" text="احجز موعدًا للمريض واختر الخدمة ليظهر نوع الحجز هنا." />}</section>}{filteredVisits.length ? filteredVisits.map(v => <article className="visit-card" key={v.id}><div className="visit-heading"><div><span className="visit-date"><CalendarDays size={16} />{dateLabel(v.visit_date)}</span><h2>{patientById(v.patient_id)?.full_name || 'مريض غير متاح'}</h2></div>{actions('visits', v)}</div><div className="visit-body"><div><span><Stethoscope size={17} />التشخيص</span><p>{v.diagnosis}</p></div><div><span><HeartPulse size={17} />العلاج</span><p>{v.treatment}</p></div>{v.notes && <div className="visit-notes"><span>ملاحظات الطبيب</span><p>{v.notes}</p></div>}</div></article>) : <Empty title="لا توجد زيارات مسجلة" text="سجّل زيارة جديدة لتوثيق التشخيص والعلاج والمتابعة." />}</div></div>}
      </section>
    </>}
    <footer className="app-footer"><span>بسمة<span className="brand-dot">.</span> عناية تبدأ بتنظيم أفضل.</span><span><ShieldCheck size={14} />{demo ? 'بيانات تجريبية مؤقتة' : 'بيانات عيادتك في مساحة واحدة'}</span></footer>
    </main></div>
    {editor && <RecordForm {...editor} data={data} onSave={save} onClose={() => setEditor(null)} />}
    {deleting && <Modal title={`حذف ${entityNames[deleting.table]}`} onClose={() => setDeleting(null)} busy={deleteBusy}><div className="delete-content"><span className="delete-icon"><Trash2 size={25} /></span><h3>هل تريد حذف هذا السجل؟</h3><p>سيُحذف السجل نهائيًا، ولا يمكن التراجع عن هذه العملية.</p></div>{deleteError && <div className="form-alert" role="alert">{deleteError}</div>}<div className="modal-footer"><button className="button destructive" disabled={deleteBusy} onClick={() => void remove()}>{deleteBusy ? <LoaderCircle size={18} className="spin" /> : <Trash2 size={17} />}تأكيد الحذف</button><button className="button secondary" onClick={() => setDeleting(null)} disabled={deleteBusy}>إلغاء</button></div></Modal>}
    {account && <Modal title="حساب العيادة" onClose={() => setAccount(false)}><div className="account-info"><span className="profile-avatar"><UserRound size={28} /></span><h3>{demo ? 'حساب تجريبي' : 'حساب فريق العيادة'}</h3><p dir="ltr">{demo ? 'demo@basma.clinic' : user?.email}</p><p>{demo ? 'التغييرات في هذا الوضع مؤقتة وتُحذف عند إنهاء التجربة.' : 'يمكنك إدارة المرضى والمواعيد والخدمات وسجل الزيارات من القائمة الرئيسية.'}</p></div><div className="modal-footer"><button className="button secondary" onClick={() => { setAccount(false); void logout(); }}><LogOut size={17} />{demo ? 'إنهاء التجربة' : 'تسجيل الخروج'}</button></div></Modal>}
    {toast && <div className="toast" role="status"><CircleCheck size={20} /><span>{toast}</span><button className="icon-button" aria-label="إغلاق التنبيه" onClick={() => setToast('')}><X size={16} /></button></div>}
  </div>;
}

function PatientSummary({ patient: p, count, onEdit }: { patient: Patient; count: number; onEdit: () => void }) {
  return <aside className="patient-summary"><Avatar name={p.full_name} /><h2>{p.full_name}</h2><a dir="ltr" className="phone-link" href={`tel:${p.phone}`}><Phone size={15} />{p.phone}</a><span className="count-pill">{number(count)} زيارة مسجلة</span><dl><dt>تاريخ الميلاد</dt><dd>{p.birth_date ? dateLabel(p.birth_date) : 'غير مسجل'}</dd><dt>العنوان</dt><dd>{p.address || 'غير مسجل'}</dd><dt>التاريخ الطبي</dt><dd>{p.medical_history || 'لا توجد معلومات مسجلة'}</dd><dt>الحساسية</dt><dd className={p.allergies ? 'allergy-warning' : ''}>{p.allergies || 'لا توجد معلومات مسجلة'}</dd><dt>ملاحظات</dt><dd>{p.notes || 'لا توجد ملاحظات'}</dd></dl><button className="button secondary" onClick={onEdit}><Pencil size={16} />تعديل بيانات المريض</button></aside>;
}
