"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Opens the payment-plan request in a modal window instead of an always-open form. */
export function SchedulePlanDialog({ label, closeLabel, children }: { label: string; closeLabel: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="client-cta" onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog ref={dialog} className="provider-dialog" aria-label={label}>
        <div className="provider-dialog-head">
          <button type="button" className="client-icon-btn" aria-label={closeLabel} onClick={() => dialog.current?.close()}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {children}
      </dialog>
    </>
  );
}
