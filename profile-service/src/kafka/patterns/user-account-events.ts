export const USER_ACCOUNT_TOPIC =
  'user.account.events';

export const USER_ACCOUNT_EVENT_TYPES = {
  CREATED: 'user.account.created',

  DELETED: 'user.account.deleted',

  RESTORED: 'user.account.restored',
} as const;

export type UserAccountEventType =
  typeof USER_ACCOUNT_EVENT_TYPES[
    keyof typeof USER_ACCOUNT_EVENT_TYPES
  ];