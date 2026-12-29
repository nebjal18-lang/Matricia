"use client";

import { useId, useState } from "react";
import type { ConditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { shortReference } from "@/modules/shared/lib/format/display";

/** SHA-256 calculé sur l'appareil : le fichier n'est jamais envoyé. */
export async function fileFingerprint(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const fileClass = "w-full min-w-0 rounded-xl border border-input p-2 text-sm file:me-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function FileFingerprintField({ label, value, onChange, messages: m }: { label: string; value: string; onChange: (hash: string) => void; messages: ConditionsMessages }) {
  const id = useId();
  const [file, setFile] = useState<{ name: string; state: "computing" | "ready" | "error" } | null>(null);
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="font-medium">{label}</label>
      <input
        id={id}
        type="file"
        className={fileClass}
        required={!value}
        aria-describedby={`${id}-note`}
        onChange={async (event) => {
          const selected = event.target.files?.[0];
          onChange("");
          if (!selected) return setFile(null);
          setFile({ name: selected.name, state: "computing" });
          try {
            onChange(await fileFingerprint(selected));
            setFile({ name: selected.name, state: "ready" });
          } catch {
            setFile({ name: selected.name, state: "error" });
          }
        }}
      />
      <p id={`${id}-note`} className="text-sm text-muted-foreground">{m.fileNotice}</p>
      <p role="status" className="break-words text-sm">
        {file?.state === "computing" ? m.computing : file?.state === "error" ? m.fileError : file?.state === "ready" && value ? <>{m.fileReady} <bdi>{file.name}</bdi> · <bdi className="font-mono">{shortReference(value)}</bdi></> : null}
      </p>
    </div>
  );
}

export function FileCheck({ expected, messages: m }: { expected: string; messages: ConditionsMessages }) {
  const id = useId();
  const [result, setResult] = useState<"match" | "mismatch" | "error" | null>(null);
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-2 text-muted-foreground">{m.verifyFile}</summary>
      <label htmlFor={id} className="sr-only">{m.verifyFile}</label>
      <input
        id={id}
        type="file"
        className={fileClass}
        onChange={async (event) => {
          const selected = event.target.files?.[0];
          if (!selected) return setResult(null);
          try { setResult((await fileFingerprint(selected)) === expected ? "match" : "mismatch"); } catch { setResult("error"); }
        }}
      />
      <p role="status" className="mt-1 font-medium">{result === "match" ? m.verifyMatch : result === "mismatch" ? m.verifyMismatch : result === "error" ? m.fileError : null}</p>
    </details>
  );
}
