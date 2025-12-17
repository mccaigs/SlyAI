type StudentlyLogoProps = {
  className?: string;
};

export function StudentlyLogo({ className }: StudentlyLogoProps) {
  return (
    <svg
      viewBox="0 0 48 32"
      aria-hidden="true"
      role="img"
      className={className}
    >
      <path
        d="M4 10 24 2l20 8-20 8-20-8Z"
        fill="none"
        stroke="#f97316"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 18v6c4 3 20 3 24 0v-6"
        fill="none"
        stroke="#f97316"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={38} cy={14} r={2} fill="#f97316" />
    </svg>
  );
}
