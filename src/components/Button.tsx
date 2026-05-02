import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-surface-900 text-white shadow-glow hover:bg-surface-800 focus-visible:outline-surface-900",
  secondary:
    "bg-white text-surface-900 ring-1 ring-surface-200 hover:bg-surface-50 focus-visible:outline-surface-400",
  ghost:
    "bg-transparent text-surface-700 hover:bg-surface-100 focus-visible:outline-surface-300",
  danger:
    "bg-rose-600 text-white hover:bg-rose-500 focus-visible:outline-rose-600"
};

export function Button({
  children,
  className = "",
  variant = "primary",
  fullWidth = false,
  ...props
}: PropsWithChildren<ButtonProps>) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-2xl px-4 py-3 text-sm font-semibold transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
