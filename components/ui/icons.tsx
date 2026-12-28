import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const MicIcon = (p: P) => (
  <Svg {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></Svg>
);
export const MicOffIcon = (p: P) => (
  <Svg {...p}><path d="M9 9v2a3 3 0 0 0 4.6 2.5M15 10V6a3 3 0 0 0-5.8-1M5.5 11.5a6.5 6.5 0 0 0 10.4 5.2M18.5 11.5c0 .7-.1 1.3-.3 2M12 18v3M4 4l16 16" /></Svg>
);
export const BellIcon = (p: P) => (
  <Svg {...p}><path d="M6 10a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20a2.2 2.2 0 0 0 4 0" /></Svg>
);
export const MenuIcon = (p: P) => (<Svg strokeWidth={2} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>);
export const CloseIcon = (p: P) => (<Svg strokeWidth={2} {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>);
export const UploadIcon = (p: P) => (<Svg strokeWidth={2} {...p}><path d="M12 15V4M7.5 8.5 12 4l4.5 4.500M4 20h16" /></Svg>);
export const SearchIcon = (p: P) => (<Svg strokeWidth={2} {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></Svg>);
export const CheckIcon = (p: P) => (<Svg strokeWidth={2.4} {...p}><path d="m5 12.5 4.5 4.500L19 7.5" /></Svg>);
export const AlertIcon = (p: P) => (<Svg strokeWidth={2} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7.500v5M12 16.200v.1" /></Svg>);
export const HomeIcon = (p: P) => (<Svg {...p}><path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" /></Svg>);
export const DocIcon = (p: P) => (<Svg {...p}><path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6" /></Svg>);
export const ChartIcon = (p: P) => (<Svg {...p}><path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" /></Svg>);
export const MoreIcon = (p: P) => (<Svg strokeWidth={2.6} {...p}><path d="M5 12h.01M12 12h.01M19 12h.01" /></Svg>);
