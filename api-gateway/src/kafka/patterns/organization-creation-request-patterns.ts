export const ORGANIZATION_CREATION_REQUEST_PATTERNS = {
  CREATE_DRAFT: 'organization.creation_request.draft.create',

  GET_MY: 'organization.creation_request.my',

  UPDATE_DRAFT: 'organization.creation_request.draft.update',

  SUBMIT: 'organization.creation_request.submit',

  DELETE_DRAFT: 'organization.creation_request.draft.delete',

  CANCEL: 'organization.creation_request.cancel',

  //Admin
  GET_MODERATION_LIST: 'organization.creation_request.moderation.list',
  GET_MODERATION_BY_ID: 'organization.creation_request.moderation.by_id',

  TAKE_IN_REVIEW: 'organization.creation_request.moderation.take_in_review',

  REJECT: 'organization.creation_request.moderation.reject',
} as const;

export const ORGANIZATION_CREATION_REQUEST_RESPONSE_PATTERNS = [
  ORGANIZATION_CREATION_REQUEST_PATTERNS.CREATE_DRAFT,

  ORGANIZATION_CREATION_REQUEST_PATTERNS.GET_MY,

  ORGANIZATION_CREATION_REQUEST_PATTERNS.UPDATE_DRAFT,

  ORGANIZATION_CREATION_REQUEST_PATTERNS.SUBMIT,

  ORGANIZATION_CREATION_REQUEST_PATTERNS.DELETE_DRAFT,

  ORGANIZATION_CREATION_REQUEST_PATTERNS.CANCEL,

  //Admin
  ORGANIZATION_CREATION_REQUEST_PATTERNS.GET_MODERATION_LIST,
  ORGANIZATION_CREATION_REQUEST_PATTERNS.GET_MODERATION_BY_ID,
  
  ORGANIZATION_CREATION_REQUEST_PATTERNS.TAKE_IN_REVIEW,

  ORGANIZATION_CREATION_REQUEST_PATTERNS.REJECT,
] as const;