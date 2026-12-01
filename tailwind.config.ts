import type { Config } from 'tailwindcss';
const config: Config = { content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'], theme: { extend: { colors: { ink: '#15231d', forest: '#13795b', mint: '#e8f4ed', canvas: '#f7f9f7' }, boxShadow: { soft: '0 12px 40px rgba(20, 50, 35, .07)' } } }, plugins: [] };
export default config;
