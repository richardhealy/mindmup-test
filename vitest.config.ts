import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

/*
 * Two projects rather than one jsdom environment for everything.
 *
 * The lib suite is pure functions over map data and has no business paying for
 * a DOM — it stays on `node`. Only the component suite needs jsdom, and keeping
 * the split explicit means a lib/ test can never quietly start depending on
 * `window`.
 */
export default defineConfig({
  test: {
    projects: [
      {
        plugins: [tsconfigPaths()],
        test: {
          name: 'lib',
          environment: 'node',
          include: ['lib/**/*.test.ts'],
        },
      },
      {
        plugins: [tsconfigPaths()],
        test: {
          name: 'components',
          environment: 'jsdom',
          include: ['components/**/*.test.tsx'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
})
