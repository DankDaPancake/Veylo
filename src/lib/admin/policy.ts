import { email as emailSchema } from "zod";

const signInEmail = emailSchema();

export type Role = "ADMIN" | "DISPATCHER" | "RIDER";
export type Staff = { role: Role; hubId: string | null; isActive: boolean };
type Assignment = Pick<Staff, "role" | "hubId">;
export type NewAccount = Assignment & { name: string; email: string; password: string };
export type AccountChange = { id: string } & (
  | ({ action: "edit" } & Assignment)
  | { action: "deactivate"; confirm: true }
);

export function eligible(user: Staff | null) {
  return !!user?.isActive && (user.role === "ADMIN" || !!user.hubId);
}

export function canAccess(user: Staff | null, role: Role) {
  return user?.role === role && eligible(user);
}

export class AccountError extends Error {
  status: number;
  field: string;
  code: string;

  constructor(field: string, message: string, status = 400, code = "INVALID_ACCOUNT") {
    super(message);
    this.field = field;
    this.status = status;
    this.code = code;
  }
}

function text(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim() || value.includes("\0")) {
    throw new AccountError(field, "Enter a valid " + field + ".");
  }
  return value.trim();
}

function assignment({ role, hubId }: Record<string, unknown>): Assignment {
  if (role !== "ADMIN" && role !== "DISPATCHER" && role !== "RIDER") {
    throw new AccountError("role", "Select a staff role.");
  }
  if (role === "ADMIN" && hubId == null) return { role, hubId: null };
  if (typeof hubId !== "string" || !hubId.trim() || hubId.includes("\0")) {
    throw new AccountError("hubId", "Select a hub for this role.");
  }
  return { role, hubId };
}

export function parseAccount(value: unknown, mode: "create"): NewAccount;
export function parseAccount(value: unknown, mode: "change"): AccountChange;
export function parseAccount(value: unknown, mode: "create" | "change"): NewAccount | AccountChange {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AccountError("body", "Provide account details.");
  }
  const data = value as Record<string, unknown>;
  const fields = mode === "create" ? ["name", "email", "password", "role", "hubId"]
    : data.action === "deactivate" ? ["id", "action", "confirm"] : ["id", "action", "role", "hubId"];
  if (Object.keys(data).some(key => !fields.includes(key))) {
    throw new AccountError("body", "Unexpected account field.");
  }
  if (mode === "change") {
    const id = text(data.id, "id");
    if (data.action === "edit") return { id, action: "edit", ...assignment(data) };
    if (data.action !== "deactivate") throw new AccountError("body", "Invalid operation.");
    if (data.confirm !== true) throw new AccountError("confirm", "Confirm deactivation.");
    return { id, action: "deactivate", confirm: true };
  }
  const name = text(data.name, "name");
  const email = text(data.email, "email").toLowerCase();
  if (!signInEmail.safeParse(email).success) throw new AccountError("email", "Enter a valid email.");
  const { password } = data;
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new AccountError("password", "Use 8 to 128 characters.");
  }
  return { name, email, password, ...assignment(data) };
}

export function checkChange(actorId: string, target: Staff & { id: string }, change: AccountChange, unfinished: boolean) {
  if (actorId === target.id && (change.action === "deactivate" || change.role !== target.role)) {
    throw new AccountError("account", "You cannot deactivate yourself or change your own role.", 409, "SELF_CHANGE");
  }
  const affectsAssignment = change.action === "deactivate" || change.role !== target.role || change.hubId !== target.hubId;
  if (target.role === "RIDER" && affectsAssignment && unfinished) {
    throw new AccountError("account", "Resolve this Rider’s draft or published shifts first.", 409, "UNFINISHED_SHIFT");
  }
}
