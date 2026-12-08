import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { paginate, toSkipTake, toUser, type Prisma } from '@fitness/db';
import { AuthProvider } from '@fitness/types';
import type {
  AccountDeletionSchedule,
  DevicePlatform,
  Id,
  Paginated,
  User,
} from '@fitness/types';
import type {
  AdminUpdateUserInput,
  ListUsersQueryInput,
  UpdateUserInput,
} from '@fitness/validation';

import { refreshAllowance } from '../subscriptions/premium-allowance';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import { ENV, type Env } from '../config/env.module';
import { revokeAppleToken } from '../auth/social-providers';

const AVATAR_FOLDER = 'fitness-tracker/avatars';

// Mirrored in `apps/worker/src/queues/account-deletion.processor.ts`, which
// hard-deletes accounts once this many days have passed — kept in sync by hand,
// same convention as the duplicated env schemas between the two processes.
export const ACCOUNT_DELETION_GRACE_DAYS = 30;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Admin-only: every account, newest first, optionally filtered by email/name. */
  async list(query: ListUsersQueryInput): Promise<Paginated<User>> {
    const where: Prisma.UserWhereInput = query.search
      ? {
          OR: [
            { email: { contains: query.search, mode: 'insensitive' } },
            {
              profile: {
                is: {
                  displayName: { contains: query.search, mode: 'insensitive' },
                },
              },
            },
          ],
        }
      : {};

    const { skip, take } = toSkipTake(query);

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return paginate(
      rows.map((row) => {
        const user = toUser(row);
        if (row.deletionRequestedAt) {
          const scheduledDeletionAt = new Date(row.deletionRequestedAt);
          scheduledDeletionAt.setDate(
            scheduledDeletionAt.getDate() + ACCOUNT_DELETION_GRACE_DAYS,
          );
          user.scheduledDeletionAt = scheduledDeletionAt.toISOString();
          user.scheduledDeletionDaysRemaining = Math.max(
            0,
            Math.ceil(
              (scheduledDeletionAt.getTime() - Date.now()) / 86_400_000,
            ),
          );
        }
        return user;
      }),
      query,
      total,
    );
  }

  async findById(id: Id): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return toUser(user);
  }

  async update(id: Id, input: UpdateUserInput): Promise<User> {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('User not found');

    // Composite updates replace the whole object, so merge onto what is stored
    // rather than letting a partial patch blank out untouched fields.
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...(input.profile
          ? { profile: { ...current.profile, ...input.profile } }
          : {}),
        ...(input.preferences
          ? { preferences: { ...current.preferences, ...input.preferences } }
          : {}),
      },
    });

    return toUser(user);
  }

  /** Saves an Expo push token (and the platform it came from) for this device
   * and flips notifications on. Safe to call again with the same token — it
   * also refreshes the stored platform, in case the token was somehow
   * re-issued under a different one. */
  async registerPushToken(
    id: Id,
    token: string,
    platform: DevicePlatform,
  ): Promise<void> {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('User not found');

    const existing = current.pushTokens.find((entry) => entry.token === token);
    if (
      existing?.platform === platform &&
      current.preferences.notificationsEnabled
    ) {
      return;
    }

    await this.prisma.user.update({
      where: { id },
      data: {
        pushTokens: [
          ...current.pushTokens.filter((entry) => entry.token !== token),
          { token, platform },
        ],
        preferences: { ...current.preferences, notificationsEnabled: true },
      },
    });
  }

  /** Drops a push token, e.g. on logout — a stale token must not keep this device subscribed. */
  async unregisterPushToken(id: Id, token: string): Promise<void> {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('User not found');

    if (!current.pushTokens.some((entry) => entry.token === token)) return;

    await this.prisma.user.update({
      where: { id },
      data: {
        pushTokens: current.pushTokens.filter((entry) => entry.token !== token),
      },
    });
  }

  /** Uploads the image to Cloudinary and points `profile.avatarUrl` at it. */
  async updateAvatar(id: Id, file: Express.Multer.File): Promise<User> {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('User not found');

    const uploaded = await this.uploads.uploadImage(file, AVATAR_FOLDER);

    const user = await this.prisma.user.update({
      where: { id },
      data: { profile: { ...current.profile, avatarUrl: uploaded.url } },
    });

    return toUser(user);
  }

  async adminUpdate(id: Id, input: AdminUpdateUserInput): Promise<User> {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('User not found');

    const updateData: Prisma.UserUpdateInput = {};

    if (input.role) updateData.role = input.role;
    if (typeof input.emailVerified === 'boolean')
      updateData.emailVerified = input.emailVerified;
    if (typeof input.totalCredits === 'number')
      updateData.totalCredits = input.totalCredits;
    if (typeof input.remainingCredits === 'number')
      updateData.remainingCredits = input.remainingCredits;
    if (input.premiumPackageId !== undefined)
      updateData.premiumPackageId = input.premiumPackageId ?? null;
    if (input.planName !== undefined)
      updateData.planName = input.planName ?? null;
    if (input.planExpiresAt !== undefined) {
      updateData.planExpiresAt = input.planExpiresAt
        ? new Date(input.planExpiresAt)
        : null;
    }

    if (input.profile) {
      updateData.profile = { ...current.profile, ...input.profile };
    }
    if (input.preferences) {
      updateData.preferences = { ...current.preferences, ...input.preferences };
    }

    let updatedUser = await this.prisma.user.update({
      where: { id },
      data: updateData,
    });
    // An admin-assigned package starts a fresh allowance period.
    if (
      updatedUser.premiumPackageId &&
      updatedUser.premiumPackageId !== current.premiumPackageId
    ) {
      await refreshAllowance(this.prisma, id, true);
      updatedUser = await this.prisma.user.findUniqueOrThrow({ where: { id } });
    }

    return toUser(updatedUser);
  }

  /**
   * Marks the account for deletion `ACCOUNT_DELETION_GRACE_DAYS` from now and
   * revokes the refresh token, ending every session immediately. The account
   * and its data are untouched until the worker's cron sweeps it up — logging
   * back in before then (see `AuthService.login`/`loginSocial`) clears
   * `deletionRequestedAt` and the account stays active.
   */
  async requestDeletion(id: Id): Promise<AccountDeletionSchedule> {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('User not found');

    const appleTokens = current.linkedAccounts
      .filter(
        (account) =>
          account.provider === AuthProvider.Apple && account.refreshToken,
      )
      .map((account) => account.refreshToken as string);
    for (const token of appleTokens) {
      try {
        await revokeAppleToken(token, this.env);
      } catch (error) {
        this.logger.warn(
          `Apple token revocation failed during account deletion: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    const deletionRequestedAt = new Date();
    await this.prisma.user.update({
      where: { id },
      data: { deletionRequestedAt, refreshTokenHash: null },
    });

    const scheduledDeletionAt = new Date(deletionRequestedAt);
    scheduledDeletionAt.setDate(
      scheduledDeletionAt.getDate() + ACCOUNT_DELETION_GRACE_DAYS,
    );

    return {
      scheduledDeletionAt: scheduledDeletionAt.toISOString(),
      gracePeriodDays: ACCOUNT_DELETION_GRACE_DAYS,
    };
  }
}
