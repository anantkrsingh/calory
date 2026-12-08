import type { Entity, Id, IsoDate, IsoDateTime } from './common';
import type {
  ActivityLevel,
  AuthProvider,
  FitnessGoal,
  Sex,
  UnitSystem,
  UserRole,
} from './enums';

export interface UserProfile {
  displayName: string;
  avatarUrl?: string;
  dateOfBirth?: IsoDate;
  sex?: Sex;
  heightCm?: number;
  activityLevel?: ActivityLevel;
  fitnessGoals?: FitnessGoal[];
}

export interface UserPreferences {
  units: UnitSystem;
  timezone: string;
  notificationsEnabled: boolean;
}

export interface User extends Entity {
  email: string;
  emailVerified: boolean;
  role: UserRole;
  authProviders?: AuthProvider[];
  profile: UserProfile;
  preferences: UserPreferences;
  totalCredits?: number;
  remainingCredits?: number;
  /** Purchased chat tokens, spent once `remainingCredits` reaches 0. */
  tokenBalance?: number;
  /** RevenueCat package id of the premium subscription. */
  premiumPackageId?: string;
  planName?: string;
  planExpiresAt?: IsoDate;
  /** Premium allowance for the current cap period. */
  premiumTokens?: number;
  premiumTokensExpireAt?: IsoDateTime;
  dietGenerationsLeft?: number;
  /** When the premium allowance next refills. */
  premiumPeriodEndsAt?: IsoDateTime;
  /** RevenueCat store id (`app_store`, `play_store`, …). */
  premiumStore?: string;
  /** Store page where the user manages or cancels the subscription. */
  premiumManagementUrl?: string;
  premiumWillRenew?: boolean;
  /** Scheduled account deletion, included in the admin user list. */
  scheduledDeletionAt?: IsoDateTime;
  scheduledDeletionDaysRemaining?: number;
  /** Lifetime chat token usage, summed across every assistant reply. */
  lifetimeInputTokens?: number;
  lifetimeOutputTokens?: number;
  lifetimeTotalTokens?: number;
}

export interface UserSummary {
  id: Id;
  displayName: string;
  avatarUrl?: string;
}

/** Returned when an account is scheduled for deletion — the grace period
 * during which logging back in cancels it. */
export interface AccountDeletionSchedule {
  scheduledDeletionAt: IsoDateTime;
  gracePeriodDays: number;
}
