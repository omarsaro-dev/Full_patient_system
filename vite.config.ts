import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { watch: { ignored: ['**/.cache/**', '**/test-results/**', '**/artifacts/**', '**/playwright-report/**'] } },
  build: { rollupOptions: { output: { manualChunks: { supabase: ['@supabase/supabase-js'], react: ['react', 'react-dom'] } } } },
});
