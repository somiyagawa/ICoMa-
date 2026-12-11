import React, { forwardRef } from 'react';

/**
 * Shared chrome for the visual-analytics panels, so every chart card has the same
 * header rhythm: title (+ help, + optional tag) on the left, toolbar on the right,
 * one quiet sentence underneath saying how to read the chart.
 *
 * Structure note: ChartToolbar's panel zoom scales every child of the panel except
 * the first, so the header must stay the first child.
 */
interface VizPanelProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  help?: React.ReactNode;
  tag?: string;
  toolbar?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const VizPanel = forwardRef<HTMLDivElement, VizPanelProps>(
  ({ title, subtitle, help, tag, toolbar, className = '', children }, ref) => (
    <div
      ref={ref}
      className={`bg-white px-5 pt-4 pb-5 rounded-md border border-gray-200 shadow-sm flex flex-col min-w-0 ${className}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 mb-3">
        <div className="min-w-0 flex-1 basis-[15rem]">
          <h3 className="text-[0.75rem] font-bold uppercase text-academic-blue tracking-widest flex flex-wrap items-center gap-1.5 leading-5">
            <span className="min-w-0 break-words">{title}</span>
            {tag && (
              <span className="text-[0.6875rem] font-sans font-semibold tracking-wider px-1.5 py-px rounded border border-slate-200 text-slate-500 normal-case">
                {tag}
              </span>
            )}
            {help}
          </h3>
          {subtitle && <p className="mt-0.5 text-[0.78125rem] leading-snug text-slate-500 font-sans">{subtitle}</p>}
        </div>
        {toolbar && <div className="pt-0.5 ml-auto min-w-0 max-w-full">{toolbar}</div>}
      </header>
      {children}
    </div>
  )
);
VizPanel.displayName = 'VizPanel';

interface SegmentedControlProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel?: string;
}

/** Two-to-four mutually exclusive view modes ("Similarity | Transposition"). */
export function SegmentedControl<T extends string>({ value, options, onChange, ariaLabel }: SegmentedControlProps<T>) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex flex-wrap items-center max-w-full rounded-md bg-slate-100 p-0.5 font-sans">
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`px-2.5 py-1 rounded text-[0.75rem] font-medium whitespace-nowrap transition-colors ${
              active ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Small on/off chip for chart options (e.g. "Diagonal"). */
export const ChipToggle: React.FC<{ active: boolean; onClick: () => void; title?: string; children: React.ReactNode }> = ({
  active,
  onClick,
  title,
  children,
}) => (
  <button
    type="button"
    aria-pressed={active}
    title={title}
    onClick={onClick}
    className={`px-2 py-1 rounded-md text-[0.75rem] font-medium font-sans border transition-colors ${
      active ? 'bg-slate-800 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700'
    }`}
  >
    {children}
  </button>
);

/** A row of controls above a chart: options left, secondary info right. */
export const ChartControlsRow: React.FC<{ left?: React.ReactNode; right?: React.ReactNode }> = ({ left, right }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-2.5 font-sans">
    <div className="flex flex-wrap items-center gap-2">{left}</div>
    <div className="flex flex-wrap items-center gap-2 text-[0.75rem] text-slate-500">{right}</div>
  </div>
);

/** Compact labelled range input used for chart-level filters. */
export const RangeControl: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, format = v => String(v), onChange }) => (
  <label className="flex items-center gap-2 text-[0.75rem] text-slate-500 font-sans">
    <span>{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-24 h-1 cursor-pointer"
    />
    <span className="tabular-nums text-slate-700 font-medium w-8 text-right">{format(value)}</span>
  </label>
);

/**
 * Uppercase labels turn α/β into Α/Β, which read as Latin A/B. Wrap Greek
 * letters so `uppercase` styling leaves them alone.
 */
export function KeepGreek({ text }: { text: string }) {
  const parts = text.split(/([\u0370-\u03FF]+)/);
  return (
    <>
      {parts.map((part, i) =>
        /[\u0370-\u03FF]/.test(part) ? (
          <span key={i} className="normal-case">
            {part}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}
