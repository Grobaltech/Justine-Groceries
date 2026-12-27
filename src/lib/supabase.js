import { createClient } from '@supabase/supabase-js'
export const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
export const ugx = n => 'UGX ' + Number(n || 0).toLocaleString('en-UG')
export async function run(query) { const { data, error } = await query; if (error) throw error; return data }
