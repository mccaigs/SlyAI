"use client";

import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type ModelCellValue = {
  enabled: boolean;
  multiplier: number | null;
  maxTokensPerRequest: number | null;
};

type BaseProps = {
  changed?: boolean;
  disabled?: boolean;
  className?: string;
};

type NumberCellProps = BaseProps & {
  kind: "number";
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  step?: number;
  placeholder?: string;
};

type ToggleCellProps = BaseProps & {
  kind: "toggle";
  value: boolean;
  onChange: (value: boolean) => void;
};

type ModelCellProps = BaseProps & {
  kind: "model";
  value: ModelCellValue;
  onChange: (value: ModelCellValue) => void;
};

type EditableCellProps = NumberCellProps | ToggleCellProps | ModelCellProps;

function parseNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return parsed;
}

function getChangeClass(changed?: boolean): string {
  return changed
    ? "border-orange-400 bg-orange-50/70 dark:bg-orange-950/25"
    : "border-border bg-background";
}

export function EditableCell(props: EditableCellProps) {
  if (props.kind === "number") {
    return (
      <div
        className={cn(
          "rounded-md border p-1 transition-colors",
          getChangeClass(props.changed),
          props.disabled && "opacity-60",
          props.className,
        )}
      >
        <input
          type="number"
          min={props.min}
          step={props.step ?? 1}
          placeholder={props.placeholder}
          value={props.value ?? ""}
          disabled={props.disabled}
          onChange={(event) => {
            props.onChange(parseNumberInput(event.target.value));
          }}
          className="w-full rounded-sm border border-transparent bg-transparent px-2 py-1 text-sm text-foreground outline-none transition-colors focus:border-primary/40 focus:bg-background"
        />
      </div>
    );
  }

  if (props.kind === "toggle") {
    return (
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => props.onChange(!props.value)}
        className={cn(
          "inline-flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors",
          props.value
            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
            : "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
          props.changed && "ring-1 ring-orange-400",
          props.disabled && "cursor-not-allowed opacity-60",
          props.className,
        )}
      >
        {props.value ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
        {props.value ? "Enabled" : "Disabled"}
      </button>
    );
  }

  const modelCell = props.value;
  return (
    <div
      className={cn(
        "rounded-md border p-2 transition-colors",
        modelCell.enabled
          ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/25"
          : "border-zinc-300 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900",
        props.changed && "ring-1 ring-orange-400",
        props.disabled && "opacity-60",
        props.className,
      )}
    >
      <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={modelCell.enabled}
          disabled={props.disabled}
          onChange={(event) =>
            props.onChange({
              ...modelCell,
              enabled: event.target.checked,
            })
          }
          className="h-4 w-4 rounded border-border accent-emerald-600"
        />
        {modelCell.enabled ? "Enabled" : "Disabled"}
      </label>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
            Multiplier
          </label>
          <input
            type="number"
            min={0.01}
            step={0.1}
            disabled={props.disabled}
            value={modelCell.multiplier ?? ""}
            onChange={(event) =>
              props.onChange({
                ...modelCell,
                multiplier: parseNumberInput(event.target.value),
              })
            }
            className="w-full rounded border border-border bg-background px-2 py-1 text-xs text-foreground outline-none transition-colors focus:border-primary/50"
            placeholder="1.0"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
            Max Tokens
          </label>
          <input
            type="number"
            min={0}
            step={1}
            disabled={props.disabled}
            value={modelCell.maxTokensPerRequest ?? ""}
            onChange={(event) =>
              props.onChange({
                ...modelCell,
                maxTokensPerRequest: parseNumberInput(event.target.value),
              })
            }
            className="w-full rounded border border-border bg-background px-2 py-1 text-xs text-foreground outline-none transition-colors focus:border-primary/50"
            placeholder="none"
          />
        </div>
      </div>
    </div>
  );
}
