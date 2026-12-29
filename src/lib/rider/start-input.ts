import { DeliveryError } from "../delivery/error.ts";

export type StartInput = {
  expectedShiftVersion: number;
  expectedStopVersion: number;
  clientRequestId: string;
};

export function parseStartInput(body: unknown): StartInput {
  if (!body || typeof body !== "object") throw new DeliveryError(400, "INVALID_START");
  const { expectedShiftVersion, expectedStopVersion, clientRequestId } = body as Partial<StartInput>;
  function version(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
  }
  if (!version(expectedShiftVersion) || !version(expectedStopVersion) ||
      typeof clientRequestId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(clientRequestId)) {
    throw new DeliveryError(400, "INVALID_START");
  }
  return { expectedShiftVersion, expectedStopVersion, clientRequestId };
}
