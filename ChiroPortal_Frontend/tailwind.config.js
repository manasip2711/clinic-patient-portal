/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            // Design tokens from the Demo Chiropractic style guide
            colors: {
                navy: {
                    700: '#17325A',
                    800: '#0F2747', // Primary: headings, nav, secondary buttons
                    900: '#0B1F3A', // Utility bar
                },
                brand: {
                    50: '#FCEEF0',
                    DEFAULT: '#C8102E', // Logo red: main call-to-action only
                    dark: '#9E0C24',
                },
                ink: '#1A2433',
                'text-2': '#3B4556',
                muted: '#5B6576',
                surface: {
                    DEFAULT: '#F5F7FA',
                    2: '#EEF2F8',
                },
                line: {
                    DEFAULT: '#E5E8EE',
                    strong: '#D5DAE3',
                },
            },
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
            },
            spacing: {
                4.5: '1.125rem',
                5.5: '1.375rem',
                13: '3.25rem',
                18: '4.5rem',
            },
            boxShadow: {
                soft: '0 8px 32px rgba(15, 39, 71, 0.08)',
                float: '0 12px 32px rgba(15, 39, 71, 0.16)',
            },
        },
    },
    plugins: [],
}
