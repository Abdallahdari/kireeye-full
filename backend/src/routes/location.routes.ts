import { Router } from "express";
import * as locationController from "../controllers/location.controller";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/authenticate";
import { requireRole } from "../middleware/requireRole";
import { Role } from "../types";
import {
  addNeighborhoodSchema,
  cityIdParamsSchema,
  createCitySchema,
  removeNeighborhoodSchema,
} from "../validators/location.validators";

const router = Router();

/**
 * @openapi
 * /locations:
 *   get:
 *     tags: [Locations]
 *     summary: List cities and their neighborhoods (public)
 *     responses:
 *       200: { description: Cities sorted by name }
 *   post:
 *     tags: [Locations]
 *     summary: Add a city (SUPER_ADMIN only)
 *     security: [{ cookieAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: Hobyo }
 *     responses:
 *       201: { description: City added }
 *       409: { description: A city with that name already exists }
 */
router.get("/", locationController.listCities);
router.post("/", authenticate, requireRole(Role.SUPER_ADMIN), validate(createCitySchema), locationController.createCity);

/**
 * @openapi
 * /locations/{id}:
 *   delete:
 *     tags: [Locations]
 *     summary: Remove a city from the pick lists (SUPER_ADMIN only)
 *     description: Users and listings already using the city keep it.
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: City removed }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.delete(
  "/:id",
  authenticate,
  requireRole(Role.SUPER_ADMIN),
  validate(cityIdParamsSchema),
  locationController.deleteCity
);

/**
 * @openapi
 * /locations/{id}/neighborhoods:
 *   post:
 *     tags: [Locations]
 *     summary: Add a neighborhood to a city (SUPER_ADMIN or approved BUSINESS)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: Hodan }
 *     responses:
 *       201: { description: Neighborhood added }
 *   delete:
 *     tags: [Locations]
 *     summary: Remove a neighborhood from a city (SUPER_ADMIN only)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: query, name: name, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Neighborhood removed }
 */
router.post(
  "/:id/neighborhoods",
  authenticate,
  requireRole(Role.SUPER_ADMIN, Role.BUSINESS),
  validate(addNeighborhoodSchema),
  locationController.addNeighborhood
);
router.delete(
  "/:id/neighborhoods",
  authenticate,
  requireRole(Role.SUPER_ADMIN),
  validate(removeNeighborhoodSchema),
  locationController.removeNeighborhood
);

export default router;
