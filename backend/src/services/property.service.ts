import ExcelJS from "exceljs";
import { FilterQuery, PipelineStage, Types, isValidObjectId } from "mongoose";
import { Property, IProperty, MAX_PROPERTY_IMAGES } from "../models/Property";
import { User, IUser } from "../models/User";
import { AppError } from "../utils/AppError";
import { Role } from "../types";
import { CreatePropertyInput } from "../validators/property.validators";
import { deletePropertyImages, propertyImageUrl } from "../middleware/upload";
import { SOMALI_CARRIERS, normalizeSomaliPhone } from "../utils/somaliPhone";
import { escapeRegex, nationalDigits } from "../utils/search";
import { ensureNeighborhood, resolveCityName } from "./location.service";
import { styleHeaderRow, USD_FORMAT, DATE_TIME_FORMAT } from "../utils/excel";
import { logger } from "../utils/logger";

// The public site shows who posted a listing and how to reach them; admins
// also see the account email, city and role.
export const PUBLIC_OWNER_FIELDS = "firstName lastName phone";
export const ADMIN_OWNER_FIELDS = "firstName lastName email phone city role isActive";

/**
 * The database is a network hop away, so every query costs a round trip.
 * Suspended accounts change rarely: keep their ids in memory for a short while
 * (and drop them at once when an admin changes an account's status) instead of
 * asking for them on every public listing search.
 */
const SUSPENDED_CACHE_MS = 60_000;
let suspendedOwners: { ids: Types.ObjectId[]; at: number } | null = null;

async function suspendedOwnerIds(): Promise<Types.ObjectId[]> {
  if (suspendedOwners && Date.now() - suspendedOwners.at < SUSPENDED_CACHE_MS) {
    return suspendedOwners.ids;
  }
  const ids = (await User.find({ isActive: false }).distinct("_id")) as Types.ObjectId[];
  suspendedOwners = { ids, at: Date.now() };
  return ids;
}

/** Call after an account is suspended or reactivated. */
export function forgetSuspendedOwners(): void {
  suspendedOwners = null;
}

/** $lookup stages that replace `owner` with the chosen user fields (or null), like populate(). */
function ownerLookup(ownerFields: string): PipelineStage.FacetPipelineStage[] {
  const project = Object.fromEntries(ownerFields.split(/\s+/).filter(Boolean).map((f) => [f, 1]));
  return [
    {
      $lookup: {
        from: User.collection.name,
        localField: "owner",
        foreignField: "_id",
        as: "owner",
        pipeline: [{ $project: project }],
      },
    },
    { $set: { owner: { $ifNull: [{ $first: "$owner" }, null] } } },
    { $unset: "__v" },
  ];
}

export async function createProperty(
  owner: IUser,
  input: CreatePropertyInput,
  files: Express.Multer.File[]
): Promise<IProperty> {
  if (files.length === 0) {
    throw new AppError("Please add at least one image", 400);
  }
  if (files.length > MAX_PROPERTY_IMAGES) {
    throw new AppError(`You can upload up to ${MAX_PROPERTY_IMAGES} images`, 400);
  }

  const city = await resolveCityName(input.city);
  // A neighborhood not yet on the city's list is added to it, so the next poster sees it.
  const neighborhood = await ensureNeighborhood(city, input.neighborhood);

  const property = await Property.create({
    owner: owner._id,
    ...input,
    city,
    neighborhood,
    images: files.map((f) => propertyImageUrl(f.filename)),
  });

  // The poster is the signed-in user we already loaded: no need to query for them again.
  const json = property.toJSON() as unknown as Record<string, unknown>;
  json.owner = { _id: owner._id, firstName: owner.firstName, lastName: owner.lastName, phone: owner.phone };
  return json as unknown as IProperty;
}

export interface PropertyFilterOptions {
  ownerId?: string;
  listingType?: "RENT" | "SALE";
  city?: string;
  neighborhood?: string;
  minPrice?: number;
  maxPrice?: number;
  minRooms?: number;
  // Admin only: free-text search over poster name/email/phone and listing phone.
  q?: string;
  // Admin only: mobile network (e.g. "Hormuud") of the poster's or listing's phone.
  provider?: string;
  // Public site: hide listings from suspended accounts.
  excludeSuspendedOwners?: boolean;
}

interface ListPropertiesOptions extends PropertyFilterOptions {
  page?: number;
  limit?: number;
  ownerFields: string;
}

async function buildPropertyFilter(options: PropertyFilterOptions): Promise<FilterQuery<IProperty>> {
  const conditions: FilterQuery<IProperty>[] = [];

  if (options.ownerId) {
    // An ObjectId, not a string: aggregation pipelines don't cast types the way find() does.
    conditions.push({ owner: new Types.ObjectId(options.ownerId) });
  } else if (options.excludeSuspendedOwners) {
    const suspendedIds = await suspendedOwnerIds();
    if (suspendedIds.length > 0) conditions.push({ owner: { $nin: suspendedIds } });
  }

  if (options.listingType === "SALE") {
    conditions.push({ listingType: "SALE" });
  } else if (options.listingType === "RENT") {
    // Older listings have no listingType and are rentals.
    conditions.push({ listingType: { $ne: "SALE" } });
  }
  if (options.city) {
    conditions.push({ city: new RegExp(`^${escapeRegex(options.city)}$`, "i") });
  }
  if (options.neighborhood) {
    conditions.push({ neighborhood: new RegExp(escapeRegex(options.neighborhood), "i") });
  }
  if (options.minPrice !== undefined || options.maxPrice !== undefined) {
    conditions.push({
      price: {
        ...(options.minPrice !== undefined && { $gte: options.minPrice }),
        ...(options.maxPrice !== undefined && { $lte: options.maxPrice }),
      },
    });
  }
  if (options.minRooms !== undefined) {
    conditions.push({ rooms: { $gte: options.minRooms } });
  }

  if (options.q) {
    // Every word must match somewhere on the poster (so "amina farah" works),
    // or the whole query matches the listing's contact phone.
    const tokens = options.q.split(/\s+/).filter(Boolean).slice(0, 5);
    const ownerIds = await User.find({
      $and: tokens.map((token) => {
        const re = new RegExp(escapeRegex(token), "i");
        const or: FilterQuery<IUser>[] = [{ firstName: re }, { lastName: re }, { email: re }];
        const digits = nationalDigits(token);
        if (digits.length >= 3) or.push({ phone: new RegExp(escapeRegex(digits)) });
        return { $or: or };
      }),
    }).distinct("_id");

    const or: FilterQuery<IProperty>[] = [{ owner: { $in: ownerIds } }];
    const digits = nationalDigits(options.q);
    if (digits.length >= 3) or.push({ phone: new RegExp(escapeRegex(digits)) });
    conditions.push({ $or: or });
  }

  if (options.provider) {
    const prefixes = Object.entries(SOMALI_CARRIERS)
      .filter(([, name]) => name === options.provider)
      .map(([prefix]) => prefix);
    const re = new RegExp(`^\\+252(${prefixes.join("|")})`);
    const ownerIds = await User.find({ phone: re }).distinct("_id");
    conditions.push({ $or: [{ phone: re }, { owner: { $in: ownerIds } }] });
  }

  return conditions.length > 0 ? { $and: conditions } : {};
}

export async function listProperties(options: ListPropertiesOptions) {
  const page = options.page ?? 1;
  const limit = options.limit ?? 12;
  const filter = await buildPropertyFilter(options);

  // One round trip for the page, its posters and the total count.
  const [result] = await Property.aggregate<{ properties: IProperty[]; total: { n: number }[] }>([
    { $match: filter },
    {
      $facet: {
        properties: [
          { $sort: { createdAt: -1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          ...ownerLookup(options.ownerFields),
        ],
        total: [{ $count: "n" }],
      },
    },
  ]);
  const properties = result?.properties ?? [];
  const total = result?.total[0]?.n ?? 0;

  return { properties, total, page, limit, pages: Math.ceil(total / limit) };
}

const MAX_EXPORT_ROWS = 10_000;

/** Builds an .xlsx of listings (with poster details) matching the admin filters. */
export async function exportPropertiesWorkbook(options: PropertyFilterOptions): Promise<ExcelJS.Workbook> {
  const filter = await buildPropertyFilter(options);
  const properties = await Property.find(filter)
    .sort({ createdAt: -1 })
    .limit(MAX_EXPORT_ROWS)
    .populate<{ owner: IUser | null }>("owner", ADMIN_OWNER_FIELDS)
    .lean();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Guryo";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Listings", { views: [{ state: "frozen", ySplit: 1 }] });

  sheet.columns = [
    { header: "Owner name", key: "ownerName", width: 24 },
    { header: "Owner phone", key: "ownerPhone", width: 16 },
    { header: "Owner network", key: "ownerProvider", width: 14 },
    { header: "Owner email", key: "ownerEmail", width: 28 },
    { header: "Owner city", key: "ownerCity", width: 14 },
    { header: "Account status", key: "ownerStatus", width: 14 },
    { header: "Type", key: "listingType", width: 8 },
    { header: "Listing city", key: "city", width: 14 },
    { header: "Neighborhood", key: "neighborhood", width: 18 },
    { header: "Contact phone", key: "phone", width: 16 },
    { header: "Contact network", key: "provider", width: 15 },
    { header: "Rooms", key: "rooms", width: 8 },
    { header: "Bathrooms", key: "bathrooms", width: 10 },
    { header: "Price (USD; rent is monthly)", key: "price", width: 22, style: { numFmt: USD_FORMAT } },
    { header: "Deposit (USD)", key: "deposit", width: 15, style: { numFmt: USD_FORMAT } },
    { header: "Images", key: "images", width: 8 },
    { header: "Posted", key: "createdAt", width: 18, style: { numFmt: DATE_TIME_FORMAT } },
    { header: "Description", key: "description", width: 60 },
    { header: "Listing ID", key: "id", width: 26 },
  ];

  for (const p of properties) {
    const owner = p.owner;
    sheet.addRow({
      ownerName: owner ? `${owner.firstName} ${owner.lastName}` : "(deleted account)",
      ownerPhone: owner?.phone ?? "",
      ownerProvider: owner ? (normalizeSomaliPhone(owner.phone)?.provider ?? "") : "",
      ownerEmail: owner?.email ?? "",
      ownerCity: owner?.city ?? "",
      ownerStatus: owner ? (owner.isActive ? "Active" : "Suspended") : "",
      listingType: p.listingType === "SALE" ? "Sale" : "Rent",
      city: p.city,
      neighborhood: p.neighborhood,
      phone: p.phone,
      provider: normalizeSomaliPhone(p.phone)?.provider ?? "",
      rooms: p.rooms,
      bathrooms: p.bathrooms,
      price: p.price,
      deposit: p.deposit,
      images: p.images.length,
      createdAt: p.createdAt,
      description: p.description,
      id: p._id.toString(),
    });
  }

  styleHeaderRow(sheet);

  return workbook;
}

/** A single listing for the public site; hidden if its owner is suspended. */
export async function getPublicProperty(id: string): Promise<IProperty> {
  if (!isValidObjectId(id)) {
    throw new AppError("Listing not found", 404);
  }
  // The listing and its poster in one round trip.
  const [property] = await Property.aggregate<{ owner: (Record<string, unknown> & { isActive?: boolean }) | null }>([
    { $match: { _id: new Types.ObjectId(id) } },
    ...ownerLookup(`${PUBLIC_OWNER_FIELDS} isActive`),
  ]);
  if (!property || !property.owner || !property.owner.isActive) {
    throw new AppError("Listing not found", 404);
  }

  // isActive was only needed for the check above.
  delete property.owner.isActive;
  return property as unknown as IProperty;
}

/** Owners can delete their own listings; SUPER_ADMIN can delete any. */
export async function deleteProperty(id: string, actor: IUser): Promise<IProperty> {
  const property = await Property.findById(id);
  if (!property) {
    throw new AppError("Listing not found", 404);
  }

  const isOwner = property.owner.toString() === actor._id.toString();
  if (!isOwner && actor.role !== Role.SUPER_ADMIN) {
    throw new AppError("You do not have permission to delete this listing", 403);
  }

  await property.deleteOne();
  // Image cleanup is slow (several S3 calls per image) and the listing is
  // already gone, so don't make the user wait for it. deleteImage logs its
  // own failures.
  void deletePropertyImages(property.images).catch((err) => logger.error("Failed to delete listing images", err));

  return property;
}
