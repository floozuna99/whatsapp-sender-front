import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://undgndyuxhcyrzqanxuc.supabase.co'
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_-Kcpg39SU8mIX24QzpnUhA_imMLDs5p'

export const configOk = Boolean(url && key)
export const supabase = createClient(url, key)
