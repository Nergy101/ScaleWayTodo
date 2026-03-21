/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'next/core-web-vitals',
  ],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
  rules: {
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@next/next/no-html-link-for-pages': ['error', 'src/ui/app'],
  },
  overrides: [
    {
      files: ['src/__tests__/**/*.ts'],
      env: { node: true },
    },
    {
      files: ['src/api/**/*.ts'],
      env: { node: true },
    },
  ],
};
