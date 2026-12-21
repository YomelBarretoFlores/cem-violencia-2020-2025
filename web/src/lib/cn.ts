import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The custom type scale (--text-*) must be known as font sizes, or "text-caption" is dropped next to a color.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["caption", "body", "heading", "finding", "title", "display"] } },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
