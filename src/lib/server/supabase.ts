import { SUPABASE_SECRET_KEY, SUPABASE_URL } from '$app/env/private'
import { createClient } from '@supabase/supabase-js'

/**
 * Server-only Supabase client using the secret key. It bypasses row level security,
 * so every caller is responsible for its own checks (see requireAdmin).
 */
export const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

export const ARTWORK_BUCKET = 'artwork'
export const PRODUCT_IMAGES_BUCKET = 'product-images'
