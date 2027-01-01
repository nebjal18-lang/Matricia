import type { ReactNode } from "react";

/** One control with its name and, when needed, one line of help read with it. The control must carry `id` and, with a hint, `aria-describedby={`${id}-hint`}`. */
export function WorkspaceField({ id, label, hint, wide, children }: { id: string; label: string; hint?: string | undefined; wide?: boolean | undefined; children: ReactNode }) {
  return (
    <div className="ws-field" data-span={wide ? "full" : undefined}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint ? <small id={`${id}-hint`}>{hint}</small> : null}
    </div>
  );
}
