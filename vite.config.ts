import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/zustand')
          ) {
            return 'react-vendor';
          }
          if (id.includes('src/render/papercraft/')) return 'papercraft';
          return undefined;
        },
      },
    },
  },
});
