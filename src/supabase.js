import { createClient } from '@supabase/supabase-js'
const supabaseUrl = 'https://vszcjpolgnsdjdjmvuyc.supabase.co'
const supabaseKey = 'sb_publishable_mOhR47Hn-OHgEFRh1j6cOw_PzaDvENM'
export const supabase = createClient(supabaseUrl, supabaseKey)