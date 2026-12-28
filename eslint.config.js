import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/', 'test-results/', 'playwright-report/', 'reports/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    // A forgotten await makes a test pass without checking anything.
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
  {
    files: ['tests/**/*.spec.ts'],
    ...playwright.configs['flat/recommended'],
  },
  {
    files: ['tests/**/*.spec.ts'],
    rules: {
      // A test may be skipped under a condition, for a known issue, but not switched off for good.
      'playwright/no-skipped-test': ['error', { allowConditional: true }],
      // CI picks the tests by suite tag, so a test without one would never run there.
      'playwright/valid-title': [
        'error',
        {
          mustMatch: {
            test: [
              '^@TC-\\d{2,} @(SMOKE|REGRESSION) \\S',
              'Start the title with the case id and one suite tag: "@TC-01 @SMOKE ..." or "@TC-01 @REGRESSION ..."',
            ],
          },
        },
      ],
    },
  },
);
