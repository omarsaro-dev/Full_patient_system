import { useState, type FormEvent } from 'react';
import { LoaderCircle, Save } from 'lucide-react';
import Modal from './Modal';
import { today, friendlyError, validateRecord, type Data, type Row, type Table } from '../lib/model';
export const entityNames: Record<Table, string> = { patients: 'مريض', appointments: 'موعد', services: 'خدمة', visits: 'زيارة' };
export default function RecordForm({ table, row, data, patientId, onSave, onClose }: { table: Table; row?: Row; data: Data; patientId?: string; onSave: (table: Table, values: Record<string, unknown>, id?: string) => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(String((row as { patient_id?: string })?.patient_id || patientId || ''));
  const r = (row || {}) as unknown as Record<string, string>;
  const patient = data.patients.find(p => p.id === selectedPatient);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    const values: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget));
    Object.keys(values).forEach(k => { if (typeof values[k] === 'string') values[k] = values[k].trim(); });
    if (table === 'patients') values.birth_date = values.birth_date || null;
    if (table === 'services') values.price = Number(values.price);
    if (table === 'appointments') { values.service_id = values.service_id || null; values.patient_phone = patient?.phone || ''; }
    try { validateRecord(table, values, data, row?.id); setBusy(true); await onSave(table, values, row?.id); onClose(); }
    catch (err) { setError(friendlyError(err)); }
    finally { setBusy(false); }
  }
  const patientSelect = <label className="span-2">المريض <span>*</span><select name="patient_id" value={selectedPatient} onChange={e => setSelectedPatient(e.target.value)} required><option value="">اختر المريض</option>{data.patients.map(p => <option key={p.id} value={p.id}>{p.full_name} — {p.phone}</option>)}</select>{patient && <small dir="ltr">{patient.phone}</small>}</label>;
  return <Modal title={`${row ? 'تعديل' : 'إضافة'} ${entityNames[table]}`} subtitle="أدخل البيانات أدناه. الحقول المميزة بعلامة * مطلوبة." onClose={onClose} busy={busy}><form onSubmit={submit}><fieldset disabled={busy} className="form-grid">
    {table === 'patients' && <>
      <label className="span-2">الاسم الكامل <span>*</span><input name="full_name" defaultValue={r.full_name} placeholder="اسم المريض بالكامل" maxLength={160} required /></label>
      <label>رقم الهاتف <span>*</span><input name="phone" dir="ltr" type="tel" defaultValue={r.phone} placeholder="+201012345678" required maxLength={30} /><small>أدخل + ثم كود الدولة ورقم الهاتف</small></label>
      <label>تاريخ الميلاد<input name="birth_date" type="date" max={today()} defaultValue={r.birth_date || ''} /></label>
      <label className="span-2">العنوان<input name="address" defaultValue={r.address} placeholder="المدينة، الشارع" maxLength={500} /></label>
      <label>التاريخ الطبي<textarea name="medical_history" defaultValue={r.medical_history} placeholder="الأمراض المزمنة أو الأدوية الحالية" rows={3} /></label>
      <label>الحساسية<textarea name="allergies" defaultValue={r.allergies} placeholder="الحساسية تجاه الأدوية أو المواد" rows={3} /></label>
    </>}
    {table === 'services' && <><label className="span-2">اسم الخدمة <span>*</span><input name="name" defaultValue={r.name} required placeholder="مثال: تنظيف وتلميع الأسنان" maxLength={160} /></label><label className="span-2">السعر (ج.م) <span>*</span><input name="price" type="number" min="0" max="9999999" step="0.01" defaultValue={r.price} required placeholder="0.00" /></label></>}
    {table === 'appointments' && <>{patientSelect}<label>التاريخ <span>*</span><input type="date" name="appointment_date" defaultValue={r.appointment_date || today()} required /></label><label>الوقت <span>*</span><input type="time" name="appointment_time" defaultValue={r.appointment_time?.slice(0, 5)} required /></label><label>الخدمة<select name="service_id" defaultValue={r.service_id || ''}><option value="">بدون خدمة محددة</option>{data.services.map(s => <option key={s.id} value={s.id}>{s.name} — {s.price} ج.م</option>)}</select></label><label>الحالة<select name="status" defaultValue={r.status || 'confirmed'}><option value="confirmed">مؤكد</option><option value="completed">مكتمل</option><option value="cancelled">ملغي</option></select></label></>}
    {table === 'visits' && <>{patientSelect}{patient?.allergies && <div className="form-alert span-2">حساسية مسجلة: {patient.allergies}</div>}<label className="span-2">تاريخ الزيارة <span>*</span><input name="visit_date" type="date" defaultValue={r.visit_date || today()} required /></label><label className="span-2">التشخيص <span>*</span><textarea rows={3} name="diagnosis" defaultValue={r.diagnosis} placeholder="نتائج الفحص والتشخيص الطبي" required /></label><label className="span-2">العلاج <span>*</span><textarea rows={3} name="treatment" defaultValue={r.treatment} placeholder="الإجراء العلاجي وخطة المتابعة" required /></label></>}
    {table !== 'services' && <label className="span-2">ملاحظات إضافية<textarea name="notes" defaultValue={r.notes} rows={2} placeholder="أضف أي تفاصيل أخرى…" /></label>}
    </fieldset>{error && <p role="alert" className="form-alert">{error}</p>}<div className="modal-footer"><button type="submit" className="button primary" disabled={busy}>{busy ? <LoaderCircle size={18} className="spin" /> : <Save size={18} />}{busy ? 'جارٍ الحفظ…' : 'حفظ البيانات'}</button><button type="button" className="button secondary" onClick={onClose} disabled={busy}>إلغاء</button></div></form></Modal>;
}
