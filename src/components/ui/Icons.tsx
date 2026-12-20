/** Custom line icon set — 24px grid, 1.6 stroke, rounded joins. */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 22): SVGProps<SVGSVGElement> => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round",
});
const I = (d: React.ReactNode) => function Icon({ size, ...p }: P) { return <svg {...base(size)} {...p}>{d}</svg>; };

export const Plus = I(<path d="M12 5v14M5 12h14" />);
export const Minus = I(<path d="M5 12h14" />);
export const Close = I(<path d="M6 6l12 12M18 6L6 18" />);
export const Check = I(<path d="M5 12.5l4.2 4.2L19 7" />);
export const ChevronLeft = I(<path d="M14.5 5.5L8 12l6.5 6.5" />);
export const ChevronRight = I(<path d="M9.5 5.5L16 12l-6.5 6.5" />);
export const ChevronDown = I(<path d="M6 9.5l6 6 6-6" />);
export const Search = I(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>);
export const Camera = I(<><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.3l1.4-2h5.6l1.4 2h1.3A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" /><circle cx="12" cy="12.5" r="3.4" /></>);
export const Barcode = I(<><path d="M4 7V5.5A1.5 1.5 0 0 1 5.5 4H7M17 4h1.5A1.5 1.5 0 0 1 20 5.5V7M20 17v1.5a1.5 1.5 0 0 1-1.5 1.5H17M7 20H5.5A1.5 1.5 0 0 1 4 18.5V17" /><path d="M8 8v8M11 8v8M13.5 8v8M16 8v8" /></>);
export const Calendar = I(<><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M8 3.5v4M16 3.5v4M4 10h16" /></>);
export const Send = I(<path d="M12 19V5M6 11l6-6 6 6" />);
export const Heart = I(<path d="M12 19.5s-7.5-4.4-7.5-9.8A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.4c0 5.4-7.5 9.8-7.5 9.8z" />);
export const Trash = I(<><path d="M5 7h14M10 7V5h4v2M7 7l.8 11.2A2 2 0 0 0 9.8 20h4.4a2 2 0 0 0 2-1.8L17 7" /></>);
export const Undo = I(<><path d="M9 8H5V4" /><path d="M5.3 8A7.5 7.5 0 1 1 6 16.5" /></>);
export const Copy = I(<><rect x="8" y="8" width="11" height="11" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></>);
export const Bell = I(<><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5h4" /></>);
export const Settings = I(<><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6" /></>);
export const Image = I(<><rect x="4" y="5" width="16" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M5 17l4.5-4.5 3.5 3.5 2.5-2.5L20 18" /></>);
export const Edit = I(<path d="M5 19l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3L9 18z" />);
export const Bolt = I(<path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12z" />);
export const Clock = I(<><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>);
export const Download = I(<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />);
export const Flash = I(<path d="M13 3L6 13h5l-1 8 7-10h-5z" />);
export const Keyboard = I(<><rect x="3.5" y="6.5" width="17" height="11" rx="2.5" /><path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 14h8" /></>);
export const More = I(<><circle cx="6" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18" cy="12" r="1" fill="currentColor" /></>);

/* Meal glyphs */
export const Sunrise = I(<><path d="M4 18h16M7 18a5 5 0 0 1 10 0" /><path d="M12 5v3M5.6 9.6l1.6 1.6M18.4 9.6l-1.6 1.6" /></>);
export const Sun = I(<><circle cx="12" cy="12" r="3.8" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>);
export const Moon = I(<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />);
export const Sparkle = I(<path d="M12 3.5c.6 4.3 2.2 5.9 6.5 6.5-4.3.6-5.9 2.2-6.5 6.5-.6-4.3-2.2-5.9-6.5-6.5 4.3-.6 5.9-2.2 6.5-6.5zM18.5 15.5c.25 1.6.9 2.25 2.5 2.5-1.6.25-2.25.9-2.5 2.5-.25-1.6-.9-2.25-2.5-2.5 1.6-.25 2.25-.9 2.5-2.5z" />);
export const Cookie = I(<><path d="M20 12.5A8 8 0 1 1 11.5 4a3 3 0 0 0 3.5 3.5 3 3 0 0 0 5 5z" /><path d="M9 10h.01M8.5 15h.01M13 14.5h.01" /></>);
