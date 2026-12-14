import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFreePlanSubtitle,
  getFreePlanGalleryAllowance,
  hasValidationErrors,
  validateConfirmPassword,
  validateEmail,
  validateLoginForm,
  validateName,
  validateNewPassword,
  validateRegistrationForm,
  validateResetPasswordForm,
} from './authValidation';

test('getFreePlanGalleryAllowance reflects configured Free plan limit', () => {
  assert.equal(getFreePlanGalleryAllowance(), 3);
  assert.equal(
    formatFreePlanSubtitle(),
    'Start free with 3 active galleries. No credit card needed.',
  );
});

test('validateName returns simple human-readable errors', () => {
  assert.equal(validateName(''), 'Please enter your name.');
  assert.equal(validateName('   '), 'Please enter your name.');
  assert.equal(validateName('A'), 'Please enter at least 2 characters.');
  assert.equal(validateName('Solana Photo Co.'), null);
});

test('validateEmail checks syntax cleanly', () => {
  assert.equal(validateEmail(''), 'Enter a valid email address.');
  assert.equal(validateEmail('not-an-email'), 'Enter a valid email address.');
  assert.equal(validateEmail('hello@piclaya'), 'Enter a valid email address.');
  assert.equal(validateEmail('clara@studio.ph'), null);
});

test('validateNewPassword and validateConfirmPassword enforce 8-char rule and match', () => {
  assert.equal(validateNewPassword(''), 'Please enter a password.');
  assert.equal(validateNewPassword('1234567'), 'Password must be at least 8 characters.');
  assert.equal(validateNewPassword('12345678'), null);

  assert.equal(validateConfirmPassword('12345678', ''), 'Please re-enter your password.');
  assert.equal(validateConfirmPassword('12345678', '87654321'), "Your passwords don't match.");
  assert.equal(validateConfirmPassword('12345678', '12345678'), null);
});

test('validateRegistrationForm collects all field errors at once and clears when valid', () => {
  const invalid = validateRegistrationForm({
    fullName: '',
    email: 'invalid',
    password: 'short',
    confirmPassword: 'other',
  });
  assert.equal(hasValidationErrors(invalid), true);
  assert.equal(invalid.fullName, 'Please enter your name.');
  assert.equal(invalid.email, 'Enter a valid email address.');
  assert.equal(invalid.password, 'Password must be at least 8 characters.');
  assert.equal(invalid.confirmPassword, "Your passwords don't match.");

  const valid = validateRegistrationForm({
    fullName: 'Clara Reyes',
    email: 'clara@studio.ph',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(hasValidationErrors(valid), false);
});

test('validateLoginForm and validateResetPasswordForm validate required inputs', () => {
  const badLogin = validateLoginForm({ email: 'bad', password: '' });
  assert.equal(badLogin.email, 'Enter a valid email address.');
  assert.equal(badLogin.password, 'Please enter your password.');

  const okLogin = validateLoginForm({ email: 'clara@studio.ph', password: 'secret' });
  assert.equal(hasValidationErrors(okLogin), false);

  const badReset = validateResetPasswordForm({ password: 'abc', confirmPassword: 'xyz' });
  assert.equal(badReset.password, 'Password must be at least 8 characters.');
  assert.equal(badReset.confirmPassword, "Your passwords don't match.");

  const okReset = validateResetPasswordForm({
    password: 'newpassword1',
    confirmPassword: 'newpassword1',
  });
  assert.equal(hasValidationErrors(okReset), false);
});
