/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./index.html'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                mono: ['JetBrains Mono', 'ui-monospace', 'monospace']
            },
            colors: {
                slate: { 450: '#8492a6', 550: '#58677b', 555: '#556377', 650: '#405066', 750: '#29374a', 850: '#172033' },
                indigo: { 450: '#7378f2', 455: '#7075ef' },
                emerald: { 350: '#55d9a5', 450: '#26c98b', 455: '#23c588', 955: '#042f27' },
                rose: { 455: '#f04f70', 955: '#3a0715' },
                pink: { 450: '#f05bb5' },
                amber: { 550: '#d89a16', 955: '#371f03' }
            }
        }
    },
    plugins: []
};
