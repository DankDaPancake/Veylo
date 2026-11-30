import { requireHubRole, type HubAccess } from "./require-hub-role";

export type F02Access = HubAccess;

export function requireF02Dispatcher(headers: Headers): Promise<F02Access> {
  return requireHubRole(headers, "DISPATCHER");
}
