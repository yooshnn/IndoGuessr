import { defineConfig } from 'vitest/config';

// Relative base: the same build works at yooshnn.github.io/indoguessr/ and anywhere else.
export default defineConfig({
  base: './',
  build: { target: 'es2022', outDir: 'dist', assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
