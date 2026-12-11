import { localInput, parseLocalDateTime } from "../orders/validation.ts";

export type ReportSearch = Record<string, string | string[] | undefined>;

export type ReportWindow = {
  start: Date;
  end: Date;
  shiftId?: string;
  riderId?: string;
};

export function parseReportFilters(search: ReportSearch, now = new Date()) {
  const today = localInput(now).slice(0, 10);
  const defaultDates = search.from === undefined && search.to === undefined;
  const values = {
    from: defaultDates ? today : typeof search.from === "string" ? search.from : "",
    to: defaultDates ? today : typeof search.to === "string" ? search.to : "",
    shift: typeof search.shift === "string" ? search.shift : "",
    rider: typeof search.rider === "string" ? search.rider : "",
  };
  const start = parseLocalDateTime(values.from + " 00:00");
  const last = parseLocalDateTime(values.to + " 00:00");
  if (!start || !last || start > last) {
    return { ok: false, values, message: "Choose a valid start and end date in chronological order." } as const;
  }
  if ([search.shift, search.rider].some(value => value !== undefined &&
    (typeof value !== "string" || value.length > 128 || value.includes("\u0000")))) {
    return { ok: false, values, message: "Choose one shift and one rider from the available filters." } as const;
  }
  const end = new Date(last.getTime() + 86_400_000);
  if (end.getUTCFullYear() > 9999) {
    return { ok: false, values, message: "Choose an end date within the supported calendar range." } as const;
  }
  const window: ReportWindow = {
    start,
    end,
    shiftId: values.shift || undefined,
    riderId: values.rider || undefined,
  };
  return { ok: true, values, window } as const;
}