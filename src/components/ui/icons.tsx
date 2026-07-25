/** Inline stroke icons — 1.5px, 16px grid, currentColor. No icon library. */

type IconProps = React.SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconSun = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1v1.5M8 13.5V15M15 8h-1.5M2.5 8H1M12.95 3.05l-1.06 1.06M4.11 11.89l-1.06 1.06M12.95 12.95l-1.06-1.06M4.11 4.11L3.05 3.05" />
  </Icon>
);

export const IconMoon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M13.5 9.5A5.8 5.8 0 016.5 2.5a5.8 5.8 0 100 11 5.8 5.8 0 007-4z" />
  </Icon>
);

export const IconType = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 4V3h7v1M6 3v10M4.5 13h3" />
    <path d="M10 8.5V8h3.5v.5M11.75 8v5M10.75 13h2" />
  </Icon>
);

export const IconPage = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="1.5" width="10" height="13" rx="1.5" />
    <path d="M5.5 5h5M5.5 8h5M5.5 11h3" />
  </Icon>
);

export const IconRunning = (p: IconProps) => (
  <Icon {...p}>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M1.5 5.5h13M1.5 10.5h13" />
  </Icon>
);

export const IconChart = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2 13.5h12" />
    <rect x="3" y="8" width="2.6" height="4" rx="0.6" />
    <rect x="6.7" y="5" width="2.6" height="7" rx="0.6" />
    <rect x="10.4" y="2.5" width="2.6" height="9.5" rx="0.6" />
  </Icon>
);

export const IconDocs = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 1.5h5L12.5 4.5v9a1 1 0 01-1 1h-7a1 1 0 01-1-1v-11a1 1 0 011-1z" />
    <path d="M9.5 1.5v3h3" />
  </Icon>
);

export const IconDownload = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 2v8M4.5 7L8 10.5 11.5 7M2.5 13.5h11" />
  </Icon>
);

export const IconClose = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
  </Icon>
);

export const IconPlus = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 3v10M3 8h10" />
  </Icon>
);

export const IconTrash = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.6 9a1 1 0 001 1h4.8a1 1 0 001-1L12 4" />
  </Icon>
);

export const IconChevron = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 3.5L10.5 8 6 12.5" />
  </Icon>
);

export const IconPanelLeft = (p: IconProps) => (
  <Icon {...p}>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M6 2.5v11" />
  </Icon>
);

export const IconPanelRight = (p: IconProps) => (
  <Icon {...p}>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M10 2.5v11" />
  </Icon>
);

export const IconUpload = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 12V4M4.5 7L8 3.5 11.5 7M2.5 13.5h11" />
  </Icon>
);

export const IconCheck = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 8.5L6.5 12 13 4.5" />
  </Icon>
);

export const IconHistory = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 8a5.5 5.5 0 105.5-5.5A5.4 5.4 0 003.8 4.6" />
    <path d="M2.2 2.2v2.6h2.6M8 5v3.2l2.2 1.3" />
  </Icon>
);

export const IconBreak = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 4V2.5h10V4M3 12v1.5h10V12" />
    <path d="M1.5 8h2M6 8h4M12.5 8h2" strokeDasharray="0 0" />
  </Icon>
);
