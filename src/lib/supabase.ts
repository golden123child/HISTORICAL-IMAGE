import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Only public configuration belongs in a browser bundle. Database access is controlled by RLS.
export const supabase = url && key ? createClient(url, key) : null;
