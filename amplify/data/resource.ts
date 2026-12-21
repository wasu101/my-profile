import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

const schema = a.schema({
  Project: a
    .model({
      title: a.string().required(),
      descriptionTh: a.string().required(),
      descriptionEn: a.string().required(),
      tech: a.string().array(),
      demoLink: a.string(),
      /** S3 key of the cover image, under projects/ */
      imageKey: a.string(),
      sortOrder: a.integer().default(0),
      published: a.boolean().default(true),
    })
    .authorization((allow) => [
      // Visitors of the public site can read
      allow.guest().to(['read']),
      // Any signed-in user (accounts are created by the admin only) can manage
      allow.authenticated(),
    ]),

  /** Site-wide settings edited in the admin, e.g. key "profileImage" → S3 path of the hero photo */
  SiteSetting: a
    .model({
      key: a.string().required(),
      value: a.string(),
    })
    .identifier(['key'])
    .authorization((allow) => [allow.guest().to(['read']), allow.authenticated()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
