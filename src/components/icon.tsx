"use client";

/** Lightweight inline SVG icons matching the Streamlit Material icons. */

interface IconProps {
  name:
    | "home"
    | "psychology_alt"
    | "policy"
    | "question_exchange"
    | "book"
    | "settings"
    | "login"
    | "logout"
    | "coin";
  size?: number;
  className?: string;
}

export function Icon({ name, size = 18, className }: IconProps) {
  const paths: Record<string, React.ReactNode> = {
    home: <path d="M3 11.5 12 4l9 7.5M5.5 10v9h5v-5h3v5h5v-9" />,
    psychology_alt: (
      <>
        <path d="M12 4a7 7 0 0 0-7 7c0 1.7.6 3.2 1.6 4.4L6 20h9v-2.2c2.3-1.1 4-3.5 4-6.8a7 7 0 0 0-7-7Z" />
        <path d="M9.5 9.5h.01M14 9.5h.01M9.5 13.5c.7.7 1.6 1 2.5 1s1.8-.3 2.5-1" />
      </>
    ),
    policy: (
      <>
        <path d="M12 3l8 3v6c0 4.4-3.2 7.9-8 9-4.8-1.1-8-4.6-8-9V6l8-3Z" />
        <path d="m9 12 2 2 4-4.5" />
      </>
    ),
    question_exchange: (
      <>
        <path d="M8 5H5v3M16 19h3v-3" />
        <path d="M5 8c0-1.7 1.3-3 3-3h2M19 16c0 1.7-1.3 3-3 3h-2" />
        <path d="M9.6 9.2c.2-1.2 1.2-2 2.5-2 1.4 0 2.4.9 2.4 2.1 0 1.9-2.4 2-2.4 3.6M12.1 16h.01" />
      </>
    ),
    book: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
        <path d="M4 18a2.5 2.5 0 0 1 2.5-2.5H20" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.8 13 5.4l2.7-.7 1.3 2.3 2.5 1.1-.6 2.7 1.9 2-1.9 2 .6 2.7-2.5 1.1-1.3 2.3-2.7-.7-1 2.6-1-2.6-2.7.7-1.3-2.3-2.5-1.1.6-2.7-1.9-2 1.9-2-.6-2.7 2.5-1.1L8.3 4.7 11 5.4l1-2.6Z" />
      </>
    ),
    login: (
      <>
        <path d="M14 4h5v16h-5" />
        <path d="M3 12h11m0 0-3.5-3.5M14 12l-3.5 3.5" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H5v16h5" />
        <path d="M21 12H10m0 0 3.5-3.5M10 12l3.5 3.5" />
      </>
    ),
    coin: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8.5v7M9.5 10.8 12 8.5l2.5 2.3" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
