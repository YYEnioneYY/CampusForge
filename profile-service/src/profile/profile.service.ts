import { Injectable } from '@nestjs/common';
import { throwRpcError } from 'src/common/rpc/throw-rpc-error';
import { RpcErrorCode } from 'src/common/rpc/rpc-error-code';

import { 
  Prisma,
  ProfileVisibility,
 } from '../generated/prisma/client';

import { firstValueFrom } from 'rxjs';
import { REFERENCE_PATTERNS } from 'src/kafka/patterns/reference-patterns';
import { MEDIA_PATTERNS } from 'src/kafka/patterns/media-patterns';

import { ProfileRepository, UpdateProfileData } from './profile.repository';
import { ReferenceKafkaService } from 'src/kafka/reference-kafka.service';
import { MediaKafkaService } from 'src/kafka/media-kafka.service';

// Utils
import { generateUsername } from './utils/generate-username';
import { getProfileVisibilityOptions } from './utils/get-profile-visibility-options';

// Dto & Response
import { CreateUserProfileDto } from './dto/create-user-profile.dto';

import { GetMyProfileDto } from './dto/get-my-profile.dto';
import { ProfileResponse } from './types/profile-response.type';

import { UpdateMyProfileDto } from './dto/update-my-profile.dto';

import { ChangeUsernameDto } from './dto/change-username.dto';
import type { ChangeUsernameResponse } from './types/change-username-response.type';

import { ProfileRecord } from './profile.repository';

import { GetReferenceCountryPayload } from './types/reference-country.type';
import { GetReferenceCountryResponse } from './types/reference-country.type';

import type { ProfileVisibilityOptionsResponse } from './types/profile-visibility-options-response.type';

import { ChangeProfileVisibilityDto } from './dto/change-profile-visibility.dto';
import { ChangeProfileVisibilityResponse } from './types/change-profile-visibility-response.type';

import { MediaFileReadyDto } from './dto/media-file-ready.dto';

import { SearchProfilesDto } from './dto/search-profiles.dto';
import type { SearchProfilesResponse } from './types/search-profiles-response.type';

import { GetPublicProfileDto } from './dto/get-public-profile.dto';
import type { ProfileByUsernameResponse } from './types/profile-by-username-response.type';

import { DeleteMyAvatarDto } from './dto/delete-my-avatar.dto';

import { GetPublicProfilesByUserIdsDto } from './dto/get-public-profiles-by-user-ids.dto';
import type { GetPublicProfilesByUserIdsResponse } from './types/get-public-profiles-by-user-ids-response.type';

import { AccountDeletedEventDto } from './dto/account-deleted-event.dto';
import { AccountRestoredEventDto } from './dto/account-restored-event.dto';

import {
  ProfileAccountRepository,
} from './profile-account.repository';

@Injectable()
export class ProfileService {
  constructor(
    private readonly mediaKafkaService: MediaKafkaService,
    private readonly profileRepository: ProfileRepository,
    private readonly referenceKafkaService: ReferenceKafkaService,
    private readonly profileAccountRepository: ProfileAccountRepository,
  ) {}

  async createForUser(
    dto: CreateUserProfileDto,
    sequence: bigint,
  ): Promise<void> {
    const username =
      generateUsername(dto.userId);

    await this.profileAccountRepository
      .createForUser(
        {
          userId: dto.userId,

          username,

          firstName: dto.firstName,
          lastName: dto.lastName,
        },
        sequence,
      );
  }

  async getMyProfile(
    dto: GetMyProfileDto,
  ): Promise<ProfileResponse> {
    const profile = await this.profileRepository.findByUserId(dto.userId);
  
    if (!profile) {
      throwRpcError(
        RpcErrorCode.PROFILE_NOT_FOUND,
        'Profile not found',
      );
    }
  
    return this.mapProfile(profile);
  }

  async searchProfiles(
    dto: SearchProfilesDto,
  ): Promise<SearchProfilesResponse> {
    const result =
      await this.profileRepository
        .searchProfiles(
          dto.q,
          dto.page,
          dto.limit,
        );

    const totalPages =
      Math.ceil(
        result.total / dto.limit,
      );

    return {
      items: result.profiles.map(
        (profile) => ({
          userId:
            profile.userId,

          username:
            profile.username,

          firstName:
            profile.firstName,

          lastName:
            profile.lastName,

          middleName:
            profile.middleName,

          avatarId:
            profile.avatarId,

          isPrivate:
            profile.visibility ===
            ProfileVisibility.PRIVATE,
        }),
      ),

      meta: {
        page:
          dto.page,

        limit:
          dto.limit,

        total:
          result.total,

        totalPages,

        hasNextPage:
          dto.page < totalPages,

        hasPreviousPage:
          dto.page > 1,
      },
    };
  }

  async getProfileByUsername(
    dto: GetPublicProfileDto,
  ): Promise<ProfileByUsernameResponse> {
    const profile =
      await this.profileRepository.findByUsername(
        dto.username,
      );

    if (!profile) {
      throwRpcError(
        RpcErrorCode.PROFILE_NOT_FOUND,
        'Profile not found',
      );
    }

    const isPrivate =
      profile.visibility ===
      ProfileVisibility.PRIVATE;

    return {
      profile: {
        userId:
          profile.userId,

        username:
          profile.username,

        firstName:
          profile.firstName,

        lastName:
          profile.lastName,

        middleName:
          profile.middleName,

        avatarId:
          profile.avatarId,

        bio:
          isPrivate
            ? null
            : profile.bio,

        headline:
          isPrivate
            ? null
            : profile.headline,

         position:
          isPrivate
            ? null
            : profile.position,

         company:
          isPrivate
            ? null
            : profile.company,

         workTimeZone:
          isPrivate
            ? null
            : profile.workTimeZone,

        countryCode:
          isPrivate
            ? null
            : profile.countryCode,

        countryName:
          isPrivate
            ? null
            : profile.countryName,

        isPrivate,
      },
    };
  }

  async updateMyProfile(
    dto: UpdateMyProfileDto,
  ): Promise<ProfileResponse> {
    const existingProfile = await this.profileRepository.findByUserId(dto.userId);
  
    if (!existingProfile) {
      throwRpcError(
        RpcErrorCode.PROFILE_NOT_FOUND,
        'Profile not found',
      );
    }
  
    const updateData: UpdateProfileData = {
      firstName: dto.firstName,
      lastName: dto.lastName,
  
      middleName: dto.middleName,
  
      bio: dto.bio,

      headline: dto.headline,
      position: dto.position,
      company: dto.company,
      workTimeZone: dto.workTimeZone,
  
      dateOfBirth:
        dto.dateOfBirth === undefined
          ? undefined
          : dto.dateOfBirth === null
            ? null
            : this.parseDateOfBirth(
                dto.dateOfBirth,
              ),
    };
  
    if (dto.countryCode === null) {
      updateData.countryCode = null;
      updateData.countryName = null;
    } else if (
      dto.countryCode !== undefined
    ) {
      const response =
        await firstValueFrom(
          this.referenceKafkaService.send<
            GetReferenceCountryResponse,
            GetReferenceCountryPayload
          >(
            REFERENCE_PATTERNS.GET_COUNTRY,
            {
              code: dto.countryCode,
            },
          ),
        );
  
      updateData.countryCode =
        response.country.code2;
  
      updateData.countryName =
        response.country.name;
    }
  
    const updatedProfile =
      await this.profileRepository
        .updateByUserId(
          dto.userId,
          updateData,
        );
  
    return this.mapProfile(updatedProfile);
  }

  async changeUsername(
    dto: ChangeUsernameDto,
  ): Promise<ChangeUsernameResponse> {
    try {
      const result = await this.profileRepository.updateUsername(
        dto.userId,
        dto.username,
      );
  
      return {
        username: result.username
      };
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError
      ) {
        if (error.code === 'P2002') {
          throwRpcError(
            RpcErrorCode.USERNAME_ALREADY_TAKEN,
            'Username is already taken',
          );
        }
      }
  
      throw error;
    }
  }

  getVisibilityOptions(): ProfileVisibilityOptionsResponse {
    return {
      options: getProfileVisibilityOptions()
    };
  }

  async changeVisibility(
    dto: ChangeProfileVisibilityDto,
  ): Promise<ChangeProfileVisibilityResponse> {
    try {
      const result = await this.profileRepository.updateVisibility(
        dto.userId,
        dto.visibility,
      );

      return {
        visibility: result.visibility,
      };
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throwRpcError(
          RpcErrorCode.PROFILE_NOT_FOUND,
          'Profile not found',
        );
      }

      throw error;
    }
  }

  async handleMediaFileReady(
    dto: MediaFileReadyDto,
  ): Promise<void> {
    if (
      dto.ownerType !== 'user' ||
      dto.purpose !== 'profile_avatar'
    ) {
      return;
    }

    const existingProfile = await this.profileRepository.findByUserId(
      dto.ownerId,
    );

    if (!existingProfile) {
      throw new Error(
        `Profile not found for media owner: ${dto.ownerId}`,
      );
    }

    if (
      existingProfile.avatarId ===
      dto.mediaId
    ) {
      return;
    }

    const previousAvatarId =
      existingProfile.avatarId;

    if (previousAvatarId) {
      await firstValueFrom(
        this.mediaKafkaService.send<
          { success: true },
          {
            userId: string;
            mediaId: string;
          }
        >(
          MEDIA_PATTERNS.DELETE_PROFILE_AVATAR,
          {
            userId:
              dto.ownerId,

            mediaId:
              previousAvatarId,
          },
        ),
      );
    }

    await this.profileRepository.updateByUserId(
      dto.ownerId,
      {
        avatarId:
          dto.mediaId,
      },
    );
  }

  async deleteMyAvatar(
    dto: DeleteMyAvatarDto,
  ): Promise<{ success: true }> {
    const profile = await this.profileRepository.findByUserId(dto.userId);
  
    if (!profile) {
      throwRpcError(
        RpcErrorCode.PROFILE_NOT_FOUND,
        'Profile not found',
      );
    }
  
    if (!profile.avatarId) {
      return {
        success: true,
      };
    }
  
    await firstValueFrom(
      this.mediaKafkaService.send<
        { success: true },
        {
          userId: string;
          mediaId: string;
        }
      >(
        MEDIA_PATTERNS.DELETE_PROFILE_AVATAR,
        {
          userId:
            dto.userId,
  
          mediaId:
            profile.avatarId,
        },
      ),
    );
  
    await this.profileRepository.clearAvatarIfCurrent(
      dto.userId,
      profile.avatarId,
    );
  
    return {
      success: true,
    };
  }

  async getPublicProfilesByUserIds(
    dto: GetPublicProfilesByUserIdsDto,
  ): Promise<GetPublicProfilesByUserIdsResponse> {
    const profiles = await this.profileRepository.findSummariesByUserIds(
      dto.userIds,
    );

    const profilesByUserId =
      new Map(
        profiles.map(
          (profile) => [
            profile.userId,
            profile,
          ],
        ),
      );

    return {
      profiles:
        dto.userIds.flatMap(
          (userId) => {
            const profile =
              profilesByUserId.get(
                userId,
              );

            if (!profile) {
              return [];
            }

            return [
              {
                userId:
                  profile.userId,

                username:
                  profile.username,

                firstName:
                  profile.firstName,

                lastName:
                  profile.lastName,

                middleName:
                  profile.middleName,

                avatarId:
                  profile.avatarId,
              },
            ];
          },
        ),
    };
  }

  async handleAccountDeleted(
    dto: AccountDeletedEventDto,
    sequence: bigint,
  ): Promise<void> {
    await this.profileAccountRepository
      .applyState(
        dto.userId,
        sequence,
        new Date(dto.deletedAt),
      );
  }

  async handleAccountRestored(
    dto: AccountRestoredEventDto,
    sequence: bigint,
  ): Promise<void> {
    await this.profileAccountRepository
      .applyState(
        dto.userId,
        sequence,
        null,
      );
  }

  private parseDateOfBirth(
    value: string,
  ): Date {
    const [year, month, day] =
      value
        .split('-')
        .map(Number);

    const date = new Date(
      Date.UTC(
        year,
        month - 1,
        day,
      ),
    );

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throwRpcError(
        RpcErrorCode.VALIDATION_ERROR,
        'Invalid date of birth',
      );
    }

    return date;
  }

  private mapProfile(
    profile: ProfileRecord,
  ): ProfileResponse {
    return {
      profile: {
        username: profile.username,

        firstName: profile.firstName,
        lastName: profile.lastName,
        middleName: profile.middleName,
  
        avatarId: profile.avatarId,
        bio: profile.bio,

        headline: profile.headline,
        position: profile.position,
        company: profile.company,
        workTimeZone: profile.workTimeZone,
  
        countryCode: profile.countryCode,
        countryName: profile.countryName,
  
        dateOfBirth:
          profile.dateOfBirth
            ? profile.dateOfBirth
                .toISOString()
                .slice(0, 10)
            : null,
  
        visibility: profile.visibility,
      },
    };
  }
}