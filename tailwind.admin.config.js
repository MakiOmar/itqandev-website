/**
 * Admin dashboard theme. Scan paths live in src/styles/admin.css (@source);
 * Tailwind v4 ignores a JS `content` array here.
 */
import { sharedTailwindTheme } from './tailwind.shared.js';

/** @type {import('tailwindcss').Config} */
export default {
  ...sharedTailwindTheme,
};
