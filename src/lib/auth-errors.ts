/** Actionable messages without revealing whether an account exists. */
export function authErrorMessage(error: unknown): string {
  const e = error && typeof error === 'object' ? error as {code?:unknown;message?:unknown;status?:unknown} : {};
  const code = typeof e.code === 'string' ? e.code.toLowerCase() : '';
  const raw = typeof e.message === 'string' ? e.message : '';
  const text = raw.toLowerCase();
  if (code === 'email_not_confirmed' || text.includes('email not confirmed')) return 'Please confirm your email before signing in. You can request another confirmation link below.';
  if (code.includes('rate_limit') || e.status === 429 || text.includes('rate limit') || text.includes('too many requests')) return 'Too many email or sign-in requests. Please wait before trying again.';
  if (code === 'email_address_not_authorized' || text.includes('email address not authorized')) return 'Email delivery is not configured for this address. Please contact the Fieldwork Africa team.';
  if (code === 'unexpected_failure' && text.includes('email') || text.includes('error sending confirmation email') || text.includes('error sending email')) return 'We could not send the email. Please try again later or contact the Fieldwork Africa team.';
  if (code === 'otp_expired' || text.includes('link is invalid or has expired')) return 'This link has expired or has already been used. Request a new email below.';
  if (text.includes('failed to fetch') || text.includes('network request failed')) return 'Could not reach the account service. Check your connection and try again.';
  return raw || 'Authentication failed. Please try again.';
}
