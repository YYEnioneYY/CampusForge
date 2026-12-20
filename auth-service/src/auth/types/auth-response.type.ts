import type {
  SystemRole,
  UserStatus,
} from '../../generated/prisma/client';

export type AuthTokens = {
  accessToken: string;
  accessTokenExpiresAt: Date;

  refreshToken: string;
  refreshTokenExpiresAt: Date;
};

export type AuthResponse = {
  user: {
    id: string;
    email: string;

    systemRole: SystemRole;
    status: UserStatus;

    emailVerifiedAt: Date | null;
    createdAt: Date;
  };

  tokens: AuthTokens;
};