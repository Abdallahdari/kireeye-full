import { City, ICity } from "../models/City";
import { AppError } from "../utils/AppError";
import { escapeRegex } from "../utils/search";
import mongoose from "mongoose";
import { NEIGHBORHOODS_VERSION, SEED_CITIES, SEED_NEIGHBORHOODS } from "../utils/somaliCities";
import { logger } from "../utils/logger";

function key(name: string): string {
  return name.trim().toLowerCase();
}

function byName(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

/** Records which one-time location updates have run, so each runs only once. */
function migrations() {
  return mongoose.connection.collection<{ _id: string; appliedAt: Date }>("migrations");
}

/**
 * First start: copies the built-in city list into the database. On a database that
 * already has cities, adds the built-in neighborhoods each existing city is missing,
 * once per NEIGHBORHOODS_VERSION. Nothing is removed, and deleted cities aren't re-added.
 */
export async function seedCities(): Promise<void> {
  if ((await City.estimatedDocumentCount()) === 0) {
    await City.insertMany(
      SEED_CITIES.map((name) => ({ name, nameKey: key(name), neighborhoods: [...SEED_NEIGHBORHOODS[name]] }))
    );
    await migrations().updateOne(
      { _id: NEIGHBORHOODS_VERSION },
      { $set: { appliedAt: new Date() } },
      { upsert: true }
    );
    logger.info(`[locations] Added ${SEED_CITIES.length} starting cities`);
    return;
  }

  if (await migrations().findOne({ _id: NEIGHBORHOODS_VERSION })) return;
  let added = 0;
  for (const [name, neighborhoods] of Object.entries(SEED_NEIGHBORHOODS)) {
    const city = await City.findOne({ nameKey: key(name) });
    if (!city) continue;
    const have = new Set(city.neighborhoods.map(key));
    const missing = neighborhoods.filter((n) => !have.has(key(n)));
    if (missing.length === 0) continue;
    await City.updateOne({ _id: city._id }, { $push: { neighborhoods: { $each: missing } } });
    added += missing.length;
  }
  await migrations().updateOne({ _id: NEIGHBORHOODS_VERSION }, { $set: { appliedAt: new Date() } }, { upsert: true });
  logger.info(`[locations] ${NEIGHBORHOODS_VERSION}: added ${added} neighborhoods`);
}

/**
 * City names by lowercase key, kept in memory: resolveCityName runs on every
 * sign-up and every new listing, and the list only changes when an admin edits it.
 */
let cityNames: Map<string, string> | null = null;

function forgetCityNames(): void {
  cityNames = null;
}

export async function listCities(): Promise<ICity[]> {
  const cities = await City.find().collation({ locale: "en", strength: 2 }).sort({ name: 1 });
  for (const city of cities) city.neighborhoods.sort(byName);
  return cities;
}

/** Returns the city's stored spelling, or a 400 if it isn't on the list. */
export async function resolveCityName(name: string): Promise<string> {
  if (!cityNames) {
    const cities = await City.find().select("name nameKey").lean();
    cityNames = new Map(cities.map((c) => [c.nameKey, c.name]));
  }
  const cityName = cityNames.get(key(name));
  if (!cityName) throw new AppError("Please choose a city from the list", 400);
  return cityName;
}

export async function createCity(name: string): Promise<ICity> {
  const trimmed = name.trim();
  if (await City.exists({ nameKey: key(trimmed) })) {
    throw new AppError(`${trimmed} is already on the list`, 409);
  }
  const city = await City.create({ name: trimmed, nameKey: key(trimmed), neighborhoods: [] });
  forgetCityNames();
  return city;
}

/** Removes a city from the pick lists. Existing users and listings keep the name they have. */
export async function deleteCity(id: string): Promise<void> {
  const city = await City.findByIdAndDelete(id);
  if (!city) throw new AppError("City not found", 404);
  forgetCityNames();
}

export async function addNeighborhood(id: string, name: string): Promise<ICity> {
  const trimmed = name.trim();
  const city = await City.findById(id);
  if (!city) throw new AppError("City not found", 404);
  if (city.neighborhoods.some((n) => key(n) === key(trimmed))) {
    throw new AppError(`${trimmed} is already in ${city.name}`, 409);
  }
  city.neighborhoods.push(trimmed);
  await city.save();
  city.neighborhoods.sort(byName);
  return city;
}

/**
 * Used when a business posts a listing: returns the city's stored spelling of the
 * neighborhood, adding it to the city's list first if it's new.
 */
export async function ensureNeighborhood(cityName: string, name: string): Promise<string> {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const city = await City.findOne({ nameKey: key(cityName) });
  if (!city) return trimmed;
  const existing = city.neighborhoods.find((n) => key(n) === key(trimmed));
  if (existing) return existing;
  // $push only if still missing, in case two listings add the same name at once.
  await City.updateOne(
    { _id: city._id, neighborhoods: { $not: { $regex: `^${escapeRegex(trimmed)}$`, $options: "i" } } },
    { $push: { neighborhoods: trimmed } }
  );
  logger.info(`[locations] Added neighborhood ${trimmed} to ${city.name} from a listing`);
  return trimmed;
}

export async function removeNeighborhood(id: string, name: string): Promise<ICity> {
  const city = await City.findByIdAndUpdate(
    id,
    { $pull: { neighborhoods: { $regex: `^${escapeRegex(name.trim())}$`, $options: "i" } } },
    { new: true }
  );
  if (!city) throw new AppError("City not found", 404);
  city.neighborhoods.sort(byName);
  return city;
}
