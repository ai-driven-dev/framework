/** Why a host's CLI cannot be driven, in the words every refusal of it shares. */
export function binaryAbsentReason(binary: string): string {
  return `the ${binary} CLI is not on the PATH`;
}

/** Says what a host's missing CLI leaves standing, in the words every refusal of it shares. */
export function binaryAbsentNotice(binary: string, left: string): string {
  return `${binary}: ${left} left in place, ${binaryAbsentReason(binary)}.`;
}
