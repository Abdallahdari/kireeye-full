import { Schema, model, Document, Types } from "mongoose";

export const MAX_PROPERTY_IMAGES = 4;

// RENT: price is monthly rent. SALE: price is the asking price and deposit is 0.
export const LISTING_TYPES = ["RENT", "SALE"] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

// Map pin set by the poster. The listing page reads nearby mosques, schools,
// shops etc. around it from the OpenStreetMap data in the map tiles.
export interface IGeoPoint {
  lat: number;
  lng: number;
}

// Rough bounding box of Somalia, to catch pins dropped in the wrong place.
export const SOMALIA_BOUNDS = { minLat: -2, maxLat: 12.5, minLng: 40.5, maxLng: 51.5 };
export interface IProperty extends Document {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  listingType: ListingType;
  city: string;
  neighborhood: string;
  description: string;
  phone: string;
  rooms: number;
  bathrooms: number;
  // Both in US dollars: monthly rent (or sale price), and the one-off security deposit.
  price: number;
  deposit: number;
  // Public URLs (e.g. "/api/uploads/properties/<file>") of the images saved
  // to disk by the upload middleware — see middleware/upload.ts.
  images: string[];
  // Optional extra details (older listings have none of these).
  sizeSqm?: number;
  floor?: number;
  furnished?: boolean;
  parking?: boolean;
  location?: IGeoPoint;
  createdAt: Date;
  updatedAt: Date;
}

const propertySchema = new Schema<IProperty>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Listings created before sales existed have no value and count as RENT.
    listingType: { type: String, enum: LISTING_TYPES, default: "RENT", index: true },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    neighborhood: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    phone: { type: String, required: true, trim: true },
    rooms: { type: Number, required: true, min: 0, max: 50 },
    bathrooms: { type: Number, required: true, min: 0, max: 50 },
    price: { type: Number, required: true, min: 0, max: 100_000_000 },
    deposit: { type: Number, required: true, min: 0, max: 1_000_000 },
    sizeSqm: { type: Number, min: 1, max: 100_000 },
    floor: { type: Number, min: 0, max: 200 },
    furnished: { type: Boolean },
    parking: { type: Boolean },
    location: {
      type: new Schema<IGeoPoint>(
        {
          lat: { type: Number, required: true, min: SOMALIA_BOUNDS.minLat, max: SOMALIA_BOUNDS.maxLat },
          lng: { type: Number, required: true, min: SOMALIA_BOUNDS.minLng, max: SOMALIA_BOUNDS.maxLng },
        },
        { _id: false }
      ),
      required: false,
    },
    images: {
      type: [String],
      validate: {
        validator: (val: string[]) => val.length >= 1 && val.length <= MAX_PROPERTY_IMAGES,
        message: `A listing needs between 1 and ${MAX_PROPERTY_IMAGES} images`,
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete (ret as Record<string, unknown>).__v;
        return ret;
      },
    },
  }
);

propertySchema.index({ createdAt: -1 });
propertySchema.index({ price: 1 });

export const Property = model<IProperty>("Property", propertySchema);
