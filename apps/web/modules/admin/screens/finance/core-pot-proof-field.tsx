"use client";

import { useState } from "react";

/** The receipt never leaves the browser: only its SHA-256 fingerprint is sent with the form. */
export function CorePotProofField({ id, label, hint, ready }: { id: string; label: string; hint: string; ready: string }) {
  const [hash, setHash] = useState("");

  async function read(file: File | undefined) {
    if (!file) { setHash(""); return; }
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    setHash(Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(""));
  }

  return (
    <div className="grid gap-1">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="file" required accept="application/pdf,image/*" aria-describedby={`${id}-hint`} className="min-h-11 w-full min-w-0 rounded-lg border p-2"
        onChange={(event) => void read(event.currentTarget.files?.[0])} />
      <input type="hidden" name="proofHash" value={hash} />
      <p id={`${id}-hint`} className="text-sm">{hint}</p>
      <p role="status" className="text-sm">{hash ? ready : ""}</p>
    </div>
  );
}
