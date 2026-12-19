import { z } from "zod";
import { Types } from "mongoose";

const objectIdSchema = z.string().refine((val) => Types.ObjectId.isValid(val), { message: "Invalid id" });
const placeName = z.string().trim().min(2, "Name must be at least 2 characters").max(80);

export const cityIdParamsSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});

export const createCitySchema = z.object({
  body: z.object({ name: placeName }),
});

export const addNeighborhoodSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({ name: placeName }),
});

export const removeNeighborhoodSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: z.object({ name: z.string().trim().min(1).max(80) }),
});
