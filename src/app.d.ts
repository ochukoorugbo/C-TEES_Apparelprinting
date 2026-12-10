import type { SupabaseClient } from '@supabase/supabase-js'

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
  namespace App {
    interface Locals {
      /** Per-request client carrying the visitor's auth session. Uses the publishable key. */
      supabase: SupabaseClient
    }
  }
}

export {}
