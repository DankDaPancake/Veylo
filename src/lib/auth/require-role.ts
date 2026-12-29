import "server-only";
import { requireHubRole, type HubAccess } from "./require-hub-role";

export type RoleAccess = HubAccess;

export function requireDispatcher(headers: Headers): Promise<RoleAccess> {
  return requireHubRole(headers, "DISPATCHER");
}

export function requireRider(headers: Headers): Promise<RoleAccess> {
  return requireHubRole(headers, "RIDER");
}
