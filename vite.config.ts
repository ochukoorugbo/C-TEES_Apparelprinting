import adapter from '@sveltejs/adapter-netlify'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      // Deployed on Netlify: pages are static files and the server routes (products, orders,
      // uploads, admin, contact form) run as Netlify Functions that talk to Supabase.
      adapter: adapter(),
    }),
  ],
})
