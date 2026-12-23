import node from '@sveltejs/adapter-node';
import vercel from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// adapter-vercel creates symlinks, which Windows rejects unless Developer Mode is on.
const adapter = process.env.VERCEL ? vercel() : node();

export default defineConfig({
  plugins: [
    sveltekit({
      adapter,
      preprocess: vitePreprocess()
    })
  ]
});
