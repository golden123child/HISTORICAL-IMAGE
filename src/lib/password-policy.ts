export const passwordRequirements = 'Use at least 6 characters, including an uppercase letter and a symbol.';

export function validNewPassword(password: string): boolean {
  return password.length >= 6 && /\p{Lu}/u.test(password) && /[^\p{L}\p{N}\s]/u.test(password);
}
