import { Schema, model, Document, Types } from "mongoose";

/**
 * A city users can pick at registration and when posting a listing, with the
 * neighborhoods suggested for it. Managed by admins in the dashboard.
 */
export interface ICity extends Document {
  _id: Types.ObjectId;
  name: string;
  // Lower-cased name, so "mogadishu" and "Mogadishu" can't both exist.
  nameKey: string;
  neighborhoods: string[];
  createdAt: Date;
  updatedAt: Date;
}

const citySchema = new Schema<ICity>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, required: true, unique: true, index: true },
    neighborhoods: { type: [String], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete (ret as Record<string, unknown>).nameKey;
        delete (ret as Record<string, unknown>).__v;
        return ret;
      },
    },
  }
);

export const City = model<ICity>("City", citySchema);
