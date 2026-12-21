import { User, IUser } from "../models/User";
import { Property } from "../models/Property";
import { Report } from "../models/Report";
import { deletePropertyImages } from "../middleware/upload";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";
import { forgetSuspendedOwners } from "./property.service";
import { Role, BusinessApprovalStatus } from "../types";

interface ListUsersOptions {
  role?: Role;
  businessApproval?: BusinessApprovalStatus;
  page?: number;
  limit?: number;
}

export async function listUsers(options: ListUsersOptions) {
  const page = options.page ?? 1;
  const limit = options.limit ?? 20;
  const filter: Record<string, unknown> = {};
  if (options.role) filter.role = options.role;
  if (options.businessApproval) filter.businessApproval = options.businessApproval;

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return { users, total, page, limit, pages: Math.ceil(total / limit) };
}

export async function getUserById(id: string): Promise<IUser> {
  const user = await User.findById(id);
  if (!user) {
    throw new AppError("User not found", 404);
  }
  return user;
}

export async function updateUserStatus(
  id: string,
  isActive: boolean,
  actorId: string
): Promise<IUser> {
  if (id === actorId) {
    throw new AppError("You cannot change your own account status", 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  user.isActive = isActive;
  await user.save();
  forgetSuspendedOwners();
  return user;
}

export async function updateUserRole(
  id: string,
  role: Role,
  actorId: string
): Promise<IUser> {
  if (id === actorId) {
    throw new AppError("You cannot change your own role", 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  user.role = role;
  await user.save();
  return user;
}

export async function updateBusinessApproval(
  id: string,
  status: BusinessApprovalStatus,
  actorId: string
): Promise<IUser> {
  const user = await User.findById(id);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (user.role !== Role.BUSINESS) {
    throw new AppError("Only business accounts require approval", 400);
  }

  if (id === actorId) {
    throw new AppError("You cannot change your own approval status", 400);
  }

  user.businessApproval = status;
  await user.save();
  return user;
}

/** How many listings an account has, shown before an admin deletes it. */
export async function countUserListings(id: string): Promise<number> {
  await getUserById(id);
  return Property.countDocuments({ owner: id });
}

/**
 * Permanently deletes an account together with all of its listings (and their
 * photos) and every report filed by, about, or on a listing of the account.
 * Admin accounts are protected: change the role first to delete one.
 */
export async function deleteUser(
  id: string,
  actorId: string
): Promise<{ user: IUser; deletedListings: number; deletedReports: number }> {
  if (id === actorId) {
    throw new AppError("You cannot delete your own account", 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("User not found", 404);
  }
  if (user.role === Role.SUPER_ADMIN) {
    throw new AppError("Admin accounts can't be deleted. Change the role first.", 400);
  }

  const listings = await Property.find({ owner: user._id }).select("_id images").lean();
  const listingIds = listings.map((l) => l._id);

  const reports = await Report.deleteMany({
    $or: [{ reporter: user._id }, { reportedUser: user._id }, { property: { $in: listingIds } }],
  });
  await Property.deleteMany({ owner: user._id });
  await user.deleteOne();

  // Photo cleanup is slow (S3 calls per image) and the data is already gone.
  const images = listings.flatMap((l) => l.images);
  if (images.length > 0) {
    void deletePropertyImages(images).catch((err) => logger.error("Failed to delete images of a deleted user", err));
  }

  return { user, deletedListings: listings.length, deletedReports: reports.deletedCount };
}
