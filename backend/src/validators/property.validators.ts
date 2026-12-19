import { z } from "zod";
import { Types } from "mongoose";
import { somaliPhoneSchema } from "./auth.validators";
import { SOMALI_CARRIERS } from "../utils/somaliPhone";
import { LISTING_TYPES, SOMALIA_BOUNDS } from "../models/Property";

const objectIdSchema = z.string().refine((val) => Types.ObjectId.isValid(val), {
  message: "Invalid id",
});

// Multipart form fields arrive as strings. z.coerce.number() would turn a
// blank field into 0, so blanks are treated as missing before converting.
function formNumber(schema: z.ZodNumber) {
  return z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val === undefined ? val : Number(val)),
    schema
  );
}

const requiredNumber = z.number({ required_error: "Required", invalid_type_error: "Must be a number" });

// Optional yes/no form field: "true" / "false", or left out.
const formBoolean = z.preprocess(
  (val) => (val === "true" ? true : val === "false" ? false : val === "" ? undefined : val),
  z.boolean().optional()
);

const B = SOMALIA_BOUNDS;
const outsideSomalia = "The map pin must be inside Somalia";

export const createPropertySchema = z.object({
  body: z.object({
    // Checked against the admin-managed list in the service.
    listingType: z.enum(LISTING_TYPES).default("RENT"),
    city: z.string().trim().min(1, "Please choose a city").max(80),
    neighborhood: z.string().trim().min(2).max(80),
    description: z.string().trim().min(20, "Please describe the property in a bit more detail").max(2000),
    phone: somaliPhoneSchema,
    rooms: formNumber(requiredNumber.int().min(0).max(50)),
    bathrooms: formNumber(requiredNumber.int().min(0).max(50)),
    price: formNumber(requiredNumber.min(0).max(100_000_000)),
    // Sales have no deposit, so it may be left out there.
    deposit: formNumber(requiredNumber.min(0).max(1_000_000)).optional(),
    sizeSqm: formNumber(requiredNumber.min(1).max(100_000)).optional(),
    floor: formNumber(requiredNumber.int().min(0).max(200)).optional(),
    furnished: formBoolean,
    parking: formBoolean,
    // Optional map pin; both or neither.
    lat: formNumber(requiredNumber.min(B.minLat, outsideSomalia).max(B.maxLat, outsideSomalia)).optional(),
    lng: formNumber(requiredNumber.min(B.minLng, outsideSomalia).max(B.maxLng, outsideSomalia)).optional(),
  }).superRefine((body, ctx) => {
    if (body.listingType === "RENT" && body.deposit === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["deposit"], message: "Required" });
    }
    if (body.listingType === "RENT" && body.price > 1_000_000) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["price"], message: "Rent can be at most 1,000,000" });
    }
    if ((body.lat === undefined) !== (body.lng === undefined)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["lat"], message: "Send both lat and lng, or neither" });
    }
  }).transform(({ lat, lng, ...body }) => ({
    ...body,
    deposit: body.listingType === "SALE" ? 0 : (body.deposit ?? 0),
    location: lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
  })),
});

export const listPropertiesQuerySchema = z.object({
  query: z.object({
    listingType: z.enum(LISTING_TYPES).optional(),
    city: z.string().trim().max(80).optional(),
    neighborhood: z.string().trim().max(80).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    minRooms: z.coerce.number().int().min(0).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  }),
});

const PHONE_PROVIDERS = [...new Set(Object.values(SOMALI_CARRIERS))] as [string, ...string[]];

// Admin-only filters on top of the public ones.
const adminFilters = {
  // Matches the poster's name, email or phone, or the listing's phone.
  q: z.string().trim().max(100).optional(),
  // Mobile network of the poster's or the listing's phone number.
  provider: z.enum(PHONE_PROVIDERS).optional(),
};

export const adminListPropertiesQuerySchema = z.object({
  query: listPropertiesQuerySchema.shape.query.extend(adminFilters),
});

export const exportPropertiesQuerySchema = z.object({
  query: listPropertiesQuerySchema.shape.query.omit({ page: true, limit: true }).extend(adminFilters),
});

export const propertyIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export type CreatePropertyInput = z.infer<typeof createPropertySchema>["body"];
