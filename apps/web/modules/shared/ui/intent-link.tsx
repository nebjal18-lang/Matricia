"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Link of the signed-in spaces. `next/link` prepares every link on screen: one administration page asked the server for
 * about forty others, each with its own identity check, before anyone had clicked. Here a page is prepared once the
 * person points at its link, touches it or reaches it with the keyboard.
 */
export default function IntentLink({ prefetch, onMouseEnter, onFocus, onTouchStart, ...props }: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={prefetch ?? (wanted ? null : false)}
      onMouseEnter={(event) => { setWanted(true); onMouseEnter?.(event); }}
      onFocus={(event) => { setWanted(true); onFocus?.(event); }}
      onTouchStart={(event) => { setWanted(true); onTouchStart?.(event); }}
    />
  );
}
