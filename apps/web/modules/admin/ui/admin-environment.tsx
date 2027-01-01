"use client";

import { createContext,useContext,type ReactNode } from "react";

/** Without a provider the site is taken for the live one: asking for one reference too many is safer than forgetting it. */
const LiveSite = createContext(true);

/** Says to every administration form whether it changes the live site, which asks for an approved change reference. */
export function AdminEnvironmentProvider({ production, children }: { production: boolean; children: ReactNode }) {
  return <LiveSite.Provider value={production}>{children}</LiveSite.Provider>;
}

export function useLiveSite(): boolean {
  return useContext(LiveSite);
}
