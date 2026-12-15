import { supabase } from './supabase';
import { type Data, type Table, type Row } from './model';
export async function fetchData(): Promise<Data> {
  if (!supabase) throw new Error('يرجى إعداد بيانات الاتصال بقاعدة البيانات.');
  async function all(table: Table) {
    const rows: Row[] = [];
    for (let start = 0; ; start += 1000) {
      const { data, error } = await supabase!.from(table).select('*').order('created_at', { ascending: false }).order('id').range(start, start + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }
  const tables: Table[] = ['patients', 'services', 'appointments', 'visits'];
  const values = await Promise.all(tables.map(all));
  return Object.fromEntries(tables.map((t, i) => [t, values[i]])) as unknown as Data;
}
export async function saveRecord(table: Table, values: Record<string, unknown>, id?: string) {
  if (!supabase) throw new Error('قاعدة البيانات غير متصلة.');
  const result = id ? await supabase.from(table).update(values).eq('id', id).select().single() : await supabase.from(table).insert(values).select().single();
  if (result.error) throw result.error;
  return result.data as Row;
}
export async function deleteRecord(table: Table, id: string) {
  if (!supabase) throw new Error('قاعدة البيانات غير متصلة.');
  const { data, error } = await supabase.from(table).delete().eq('id', id).select('id').single();
  if (error) throw error;
  return data;
}
