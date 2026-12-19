import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import * as locationService from "../services/location.service";

export const listCities = asyncHandler(async (_req: Request, res: Response) => {
  const cities = await locationService.listCities();
  res.status(200).json({ success: true, data: { cities } });
});

export const createCity = asyncHandler(async (req: Request, res: Response) => {
  const city = await locationService.createCity(req.body.name);
  res.status(201).json({ success: true, message: "City added", data: { city } });
});

export const deleteCity = asyncHandler(async (req: Request, res: Response) => {
  await locationService.deleteCity(req.params.id);
  res.status(200).json({ success: true, message: "City removed" });
});

export const addNeighborhood = asyncHandler(async (req: Request, res: Response) => {
  const city = await locationService.addNeighborhood(req.params.id, req.body.name);
  res.status(201).json({ success: true, message: "Neighborhood added", data: { city } });
});

export const removeNeighborhood = asyncHandler(async (req: Request, res: Response) => {
  const city = await locationService.removeNeighborhood(req.params.id, String(req.query.name));
  res.status(200).json({ success: true, message: "Neighborhood removed", data: { city } });
});
