export const maxFailedAttempts = 3;
export const maxPhotoBytes = 5_000_000;
export const failureReasons = {
  UNREACHABLE: "Recipient unreachable",
  REFUSED: "Recipient refused",
  WRONG_OR_UNLOCATABLE_ADDRESS: "Incorrect or unlocatable address",
  UNSAFE_ACCESS: "Unsafe access",
  OTHER: "Other",
} as const;

export type FailureReason = keyof typeof failureReasons;
export function beforeArrival(reason: FailureReason) {
  return reason === "WRONG_OR_UNLOCATABLE_ADDRESS" || reason === "UNSAFE_ACCESS";
}

export function failureIssue(arrived: boolean, reason: string, comment: string) {
  if (!Object.hasOwn(failureReasons, reason)) return "Choose a failure reason.";
  if (!arrived && !beforeArrival(reason as FailureReason))
    return "Before arrival, choose an address or safety issue.";
  if ((!arrived || reason === "OTHER") && !comment.trim())
    return "Enter a comment explaining the failure.";
  if (comment.includes("\0")) return "Enter a valid comment.";
  return null;
}
