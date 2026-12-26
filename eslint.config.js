import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const reactHooksRecommended = reactHooks.configs.flat.recommended;

export default [
  { ignores: ['**/dist/**', '**/coverage/**'] },
  js.configs.recommended,
  {
    // React files run in the browser.
    files: ['client/src/**/*.{js,jsx}'],
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.browser,
    },
    plugins: reactHooksRecommended.plugins,
    rules: reactHooksRecommended.rules,
  },
  {
    // Server and config files run in Node.
    files: ['client/vite.config.js', 'eslint.config.js', 'server/**/*.js'],
    languageOptions: {
      globals: globals.node,
    },
  },
];
