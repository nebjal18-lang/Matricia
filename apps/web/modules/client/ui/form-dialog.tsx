"use client";

import { useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Opens a creation or edit form in a modal window instead of rendering it inline.
 * Native <dialog>: focus is trapped, Escape closes it and focus returns to the trigger.
 */
export function FormDialog({
  triggerLabel,
  title,
  closeLabel,
  variant = "primary",
  children,
}: {
  triggerLabel: string;
  title: string;
  closeLabel: string;
  variant?: "primary" | "secondary";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className={variant === "primary" ? "client-cta" : "client-secondary-action"}
        onClick={() => ref.current?.showModal()}
      >
        {triggerLabel}
      </button>
      <dialog ref={ref} className="client-form-dialog" aria-labelledby={titleId}>
        <div className="client-form-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="client-icon-btn" aria-label={closeLabel} onClick={() => ref.current?.close()}>
            <X aria-hidden className="size-4" />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
