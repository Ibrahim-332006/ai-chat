// The AxI "Orbit" mark. Its colors come from the theme tokens,
// so it follows Light/Dark from Settings, not only the OS
export default function Logo({ size = 28, className = '' }) {
    return (
        <svg
            className={`logo ${className}`.trim()}
            width={size}
            height={size}
            viewBox="0 0 48 48"
            aria-hidden="true"
            focusable="false"
        >
            <rect width="48" height="48" rx="12" style={{ fill: 'var(--text)' }} />
            <circle
                cx="23"
                cy="23"
                r="11"
                strokeWidth="3"
                style={{ fill: 'none', stroke: 'var(--bg)' }}
            />
            <circle
                cx="30.8"
                cy="30.8"
                r="5.5"
                strokeWidth="3"
                style={{ fill: 'var(--bg)', stroke: 'var(--text)' }}
            />
        </svg>
    )
}
