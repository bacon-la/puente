import React from 'react';

interface SaguaroIconProps {
  className?: string;
  variant?: 'badge' | 'mark';
}

export const SaguaroIcon: React.FC<SaguaroIconProps> = ({
  className = 'w-8 h-8',
  variant = 'badge',
}) => {
  if (variant === 'mark') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M12 52C18 49 25 48 32 48C39 48 46 49 52 52"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M32 13V49"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M32 34H23.5C20.5 34 18.5 32 18.5 29V23"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M32 28.5H40.5C43.5 28.5 45.5 26.5 45.5 23.5V18.5"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#1E2C29" />
      <circle cx="32" cy="32" r="24" fill="#263834" />
      <path
        d="M15 47C20.5 44.5 26.2 43.5 32 43.5C37.8 43.5 43.5 44.5 49 47"
        stroke="#4F7068"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M32 16V45"
        stroke="#E8EEEC"
        strokeWidth="5.8"
        strokeLinecap="round"
      />
      <path
        d="M32 33.5H25C22.8 33.5 21.2 31.9 21.2 29.7V24.5"
        stroke="#E8EEEC"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 29H39C41.2 29 42.8 27.4 42.8 25.2V21"
        stroke="#E8EEEC"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 18.5V41.5"
        stroke="#4F7068"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  );
};
