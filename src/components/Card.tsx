import type { HTMLAttributes, PropsWithChildren } from "react";

export function Card({ children, className = "", ...props }: PropsWithChildren<HTMLAttributes<HTMLDivElement>>) {
  return (
    <div
      className={`rounded-3xl border border-white/70 bg-white/90 p-5 shadow-card backdrop-blur ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
