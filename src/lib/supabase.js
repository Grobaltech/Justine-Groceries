import { createClient } from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL
const key=import.meta.env.VITE_SUPABASE_ANON_KEY
export const db=url&&key?createClient(url,key):null
export const ugx=n=>'UGX '+Number(n||0).toLocaleString('en-UG')
export async function run(query){const {data,error}=await query;if(error)throw error;return data}
