"use client";

export default function PrintButton({ label = "Download PDF", className = "btn ghost sm" }: { label?: string; className?: string }) {
  return (
    <button className={className} onClick={() => window.print()} aria-label="Print or save as PDF">
      {label}
    </button>
  );
}
