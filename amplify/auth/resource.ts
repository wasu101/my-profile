import { defineAuth } from '@aws-amplify/backend';

/**
 * Admin login for the portfolio back office.
 * Self sign-up is turned off in backend.ts: accounts are created only by an
 * administrator (Amplify console → Authentication → User management, or Cognito).
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});
