import { today, type Data } from './model';
export function demoData(): Data {
  const date = today();
  const created_at = new Date().toISOString();
  const patients = [
    ['p1', 'أحمد محمد علي', '+201012345678'], ['p2', 'سارة محمود حسن', '+201123456789'],
    ['p3', 'عمر خالد إبراهيم', '+201234567890'], ['p4', 'نور أحمد مصطفى', '+201045678901'],
    ['p5', 'مريم عادل يوسف', '+201156789012'], ['p6', 'يوسف حسن محمد', '+201267890123'],
    ['p7', 'هنا محمد سعيد', '+201078901234'], ['p8', 'خالد إبراهيم علي', '+201189012345'],
  ].map(([id, full_name, phone]) => ({ id, full_name, phone, birth_date: '1995-05-12', address: 'القاهرة', medical_history: '', allergies: '', notes: '', created_at }));
  const services = [
    { id: 's1', name: 'كشف واستشارة', price: 250, created_at },
    { id: 's2', name: 'تنظيف وتلميع الأسنان', price: 600, created_at },
    { id: 's3', name: 'حشو تجميلي', price: 800, created_at },
    { id: 's4', name: 'علاج جذور الأسنان', price: 1800, created_at },
    { id: 's5', name: 'تبييض الأسنان', price: 2500, created_at },
    { id: 's6', name: 'خلع الأسنان', price: 500, created_at },
  ];
  return { patients, services, appointments: [
    { id: 'a1', patient_id: 'p1', service_id: 's1', patient_phone: patients[0].phone, appointment_date: date, appointment_time: '10:00', status: 'completed', notes: '', created_at },
    { id: 'a2', patient_id: 'p2', service_id: 's2', patient_phone: patients[1].phone, appointment_date: date, appointment_time: '11:00', status: 'completed', notes: '', created_at },
    { id: 'a3', patient_id: 'p3', service_id: 's3', patient_phone: patients[2].phone, appointment_date: date, appointment_time: '12:30', status: 'confirmed', notes: '', created_at },
    { id: 'a4', patient_id: 'p4', service_id: 's1', patient_phone: patients[3].phone, appointment_date: date, appointment_time: '14:00', status: 'confirmed', notes: '', created_at },
    { id: 'a5', patient_id: 'p5', service_id: 's4', patient_phone: patients[4].phone, appointment_date: date, appointment_time: '15:00', status: 'confirmed', notes: '', created_at },
    { id: 'a6', patient_id: 'p6', service_id: 's2', patient_phone: patients[5].phone, appointment_date: date, appointment_time: '16:30', status: 'confirmed', notes: '', created_at },
  ], visits: [{ id: 'v1', patient_id: 'p1', visit_date: date, diagnosis: 'فحص دوري، التهاب بسيط باللثة.', treatment: 'تنظيف موضعي وتوجيهات للعناية اليومية باللثة.', notes: 'مراجعة بعد أسبوعين.', created_at }] };
}
