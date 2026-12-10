import adapter from '@sveltejs/adapter-node'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      // Runs as a Node server (`node build`): products, orders, uploads and admin
      // sign-in go through server routes that talk to Supabase.
      adapter: adapter(),
    }),
  ],
})
