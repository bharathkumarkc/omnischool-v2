import { twMerge } from "tailwind-merge";
import { clsx, type ClassValue } from "clsx";
import type {
  ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes,
  PropsWithChildren, ReactNode, SelectHTMLAttributes, TableHTMLAttributes,
} from "react";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

// ---- Buttons --------------------------------------------------------------

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:   "bg-slate-900 text-white hover:bg-slate-800",
  secondary: "bg-emerald-600 text-white hover:bg-emerald-500",
  outline:   "border border-slate-300 text-slate-700 hover:bg-slate-50",
  ghost:     "text-slate-600 hover:bg-slate-100",
  danger:    "border border-red-300 text-red-700 hover:bg-red-50",
};

export function Button(
  props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" | "md" },
) {
  const { variant = "primary", size = "md", className, ...rest } = props;
  const sizing = size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm";
  return (
    <button
      {...rest}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md font-medium transition disabled:opacity-50 disabled:pointer-events-none",
        sizing, BUTTON_VARIANTS[variant], className,
      )}
    />
  );
}

// ---- Cards ----------------------------------------------------------------

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn("rounded-lg border bg-white shadow-sm", className)} />;
}

export function CardHeader({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn("px-4 pt-4 pb-2", className)} />;
}

export function CardBody({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn("px-4 pb-4", className)} />;
}

// ---- Inputs ---------------------------------------------------------------

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cn(
        "w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm",
        "focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500",
        className,
      )}
    />
  );
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cn(
        "w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm",
        "focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500",
        className,
      )}
    >
      {children}
    </select>
  );
}

export function Label({ children, className }: PropsWithChildren<{ className?: string }>) {
  return <label className={cn("text-xs font-medium text-slate-600", className)}>{children}</label>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

// ---- Badges ---------------------------------------------------------------

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";
const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700",
  success: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-800",
  danger:  "bg-red-100 text-red-800",
  info:    "bg-indigo-100 text-indigo-800",
};

export function Badge({
  tone = "neutral", children, className,
}: PropsWithChildren<{ tone?: BadgeTone; className?: string }>) {
  return (
    <span className={cn(
      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
      BADGE_TONES[tone], className,
    )}>
      {children}
    </span>
  );
}

// ---- Page header ----------------------------------------------------------

export function PageHeader({
  title, subtitle, actions,
}: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="flex items-start justify-between border-b bg-white px-6 py-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

// ---- Table ----------------------------------------------------------------

export function Table({ className, ...rest }: TableHTMLAttributes<HTMLTableElement>) {
  return <table {...rest} className={cn("w-full text-sm", className)} />;
}

export function THead({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead {...rest}
      className={cn("border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500", className)}
    />
  );
}

export function TR({ className, ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr {...rest} className={cn("border-b last:border-0 hover:bg-slate-50/50", className)} />;
}

export function TH({ className, ...rest }: HTMLAttributes<HTMLTableCellElement>) {
  return <th {...rest} className={cn("px-3 py-2 text-left font-medium", className)} />;
}

export function TD({ className, ...rest }: HTMLAttributes<HTMLTableCellElement>) {
  return <td {...rest} className={cn("px-3 py-2", className)} />;
}

// ---- Empty + loading ------------------------------------------------------

export function EmptyState({
  title, hint,
}: { title: string; hint?: string }) {
  return (
    <div className="py-16 text-center">
      <div className="text-sm font-medium text-slate-700">{title}</div>
      {hint && <div className="text-xs text-slate-500 mt-1">{hint}</div>}
    </div>
  );
}

export function LoadingRow({ cols = 4 }: { cols?: number }) {
  return (
    <TR>
      {Array.from({ length: cols }).map((_, i) => (
        <TD key={i}><div className="h-3 w-24 animate-pulse rounded bg-slate-100" /></TD>
      ))}
    </TR>
  );
}
