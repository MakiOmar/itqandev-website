/**
 * Public marketing theme. Scan paths live in src/styles/site.css (@source);
 * Tailwind v4 ignores a JS `content` array here.
 */
import { sharedTailwindTheme } from './tailwind.shared.js';

/** @type {import('tailwindcss').Config} */
export default {
  ...sharedTailwindTheme,
};
