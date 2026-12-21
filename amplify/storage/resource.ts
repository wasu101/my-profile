import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'portfolioMedia',
  access: (allow) => ({
    'projects/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read', 'write', 'delete']),
    ],
    'site/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read', 'write', 'delete']),
    ],
  }),
});
