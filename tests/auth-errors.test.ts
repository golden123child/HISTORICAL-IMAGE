import {test} from 'node:test';
import assert from 'node:assert/strict';
import {authErrorMessage} from '../src/lib/auth-errors.js';
test('signup errors give useful, non-enumerating guidance',()=>{
 assert.match(authErrorMessage({code:'email_address_not_authorized'}),/delivery is not configured/);
 assert.match(authErrorMessage({code:'email_not_confirmed'}),/confirm your email/);
 assert.match(authErrorMessage({code:'over_email_send_rate_limit'}),/wait/);
 assert.match(authErrorMessage({message:'Failed to fetch'}),/connection/);
 assert.match(authErrorMessage({message:'Error sending confirmation email'}),/could not send/);
 assert.match(authErrorMessage({code:'otp_expired'}),/expired/);
 assert.equal(authErrorMessage(null),'Authentication failed. Please try again.');
});
