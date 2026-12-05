export type VisualRouteSpace = "public" | "shared" | "client" | "provider" | "franchise" | "admin";

export interface VisualRoute {
  route: string;
  space: VisualRouteSpace;
  dynamic: boolean;
  file: string;
}

export function visualRouteInventory(): VisualRoute[];
