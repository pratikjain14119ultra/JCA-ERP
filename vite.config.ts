import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  const isDisableHmr = process.env.DISABLE_HMR === 'true';
  const isBuild = command === 'build';

  return {
    // Local Electron file:// and desktop NSIS asset resolution
    base: isBuild ? './' : '/',
    publicDir: path.resolve(__dirname, 'public'),
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: /^@\/src\//, replacement: `${path.resolve(__dirname, 'src')}/` },
        { find: /^@\//, replacement: `${path.resolve(__dirname, 'src')}/` },
        { find: '@', replacement: path.resolve(__dirname, '.') },
        { find: '@root', replacement: path.resolve(__dirname, '.') },
      ],
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      strictPort: false,
      hmr: false,
      watch: isDisableHmr
        ? null
        : {
            ignored: [
              '**/dist/**',
              '**/dist-electron/**',
              '**/node_modules/**',
              '**/.git/**',
              '**/*.db',
              '**/*.sqlite',
              '**/*.sqlite-journal',
              '**/*.json',
            ],
            usePolling: false,
          },
    },
    optimizeDeps: {
      exclude: ['better-sqlite3', 'sql.js'],
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: true,
      emptyOutDir: true,
    },
  };
});
