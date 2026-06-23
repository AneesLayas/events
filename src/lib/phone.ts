import { parsePhoneNumberFromString } from "libphonenumber-js/max";

/**
 * Parse and normalize a phone number to E.164 format.
 * Throws if the number is invalid.
 */
export function normalizeToE164(input: string): string {
  const trimmed = input.trim();
  // Ensure it starts with + for international format
  const candidate = trimmed.startsWith("+") ? trimmed : `+${trimmed}`;
  const parsed = parsePhoneNumberFromString(candidate);
  if (!parsed || !parsed.isValid()) {
    throw new Error(`Invalid phone number: ${input}`);
  }
  return parsed.number; // E.164 format, e.g. +218912345678
}

/**
 * Check if a phone number is valid without throwing.
 */
export function isValidPhoneNumber(input: string): boolean {
  try {
    normalizeToE164(input);
    return true;
  } catch {
    return false;
  }
}
