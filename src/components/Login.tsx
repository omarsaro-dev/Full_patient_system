import { useState, type FormEvent } from 'react';
import { LockKeyhole, Mail, Eye, EyeOff, ShieldCheck, LoaderCircle, Check } from 'lucide-react';
import { Brand, DentalArt } from './Brand';
import { supabase, isConfigured } from '../lib/supabase';
import { friendlyError } from '../lib/model';
const demoEnabled = import.meta.env.VITE_ENABLE_DEMO === 'true';
export default function Login({ onDemo }: { onDemo: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [visible, setVisible] = useState(false);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    if (!supabase) { setError('لم يتم إعداد الاتصال. أضف بيانات Supabase إلى ملف .env.local ثم أعد تشغيل التطبيق.'); return; }
    const form = new FormData(e.currentTarget); setBusy(true);
    try { const { error } = await supabase.auth.signInWithPassword({ email: String(form.get('email')).trim(), password: String(form.get('password')) }); if (error) throw error; }
    catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  }
  return <div className="login-page"><section className="login-story"><Brand /><div className="story-content"><span className="eyebrow">عناية أفضل، إدارة أبسط</span><h1>لكل ابتسامة حكاية.<br />ولعيادتك مساحة واحدة.</h1><p>كل ما تحتاجه لإدارة يومك، متابعة مرضاك،<br />والتركيز على ما يهم فعلًا: ابتسامتهم.</p><DentalArt /><div className="story-features"><span><Check size={17} /> مواعيد منظمة</span><span><Check size={17} /> ملفات متكاملة</span><span><Check size={17} /> تجربة أسهل</span></div></div><small>بسمة — رفيق يومك في العيادة</small></section><main className="login-main"><div className="login-form"><div className="login-lock"><LockKeyhole size={26} /></div><h2>أهلًا بعودتك</h2><p>سجّل دخولك، ولنبدأ يومًا مليئًا بالابتسامات.</p><form onSubmit={login}><fieldset disabled={busy}><label>البريد الإلكتروني<div className="input-icon"><Mail size={19} /><input name="email" dir="ltr" type="email" placeholder="doctor@clinic.com" autoComplete="username" required /></div></label><label>كلمة المرور<div className="input-icon"><LockKeyhole size={19} /><input name="password" dir="ltr" type={visible ? 'text' : 'password'} placeholder="أدخل كلمة المرور" autoComplete="current-password" required /><button type="button" className="icon-button" aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label></fieldset>{error && <p className="form-alert" role="alert">{error}</p>}<button disabled={busy} className="button primary login-submit">{busy ? <LoaderCircle className="spin" size={19} /> : <LockKeyhole size={18} />}{busy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</button></form>{demoEnabled && <><div className="login-divider"><span>تعرّف على بسمة</span></div><button className="button secondary login-submit" onClick={onDemo} disabled={busy}>استكشاف النسخة التجريبية</button><p className="login-note">بيانات وهمية للتجربة، بدون التأثير على بيانات العيادة.</p></>}<div className="secure-note"><ShieldCheck size={17} /><span>{isConfigured ? 'اتصال آمن · الدخول مخصص لفريق العيادة' : 'أكمل إعداد الاتصال لتفعيل تسجيل الدخول'}</span></div></div><footer>إدارة أذكى. وقت أكثر للعناية.</footer></main></div>;
}
