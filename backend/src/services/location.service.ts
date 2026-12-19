import { City, ICity } from "../models/City";
import { AppError } from "../utils/AppError";
import { escapeRegex } from "../utils/search";
import { SEED_CITIES, SEED_MOGADISHU_DISTRICTS } from "../utils/somaliCities";
import { logger } from "../utils/logger";

function key(name: string): string {
  return name.trim().toLowerCase();
}

function byName(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

/** First start only: copies the built-in city list into the database. */
export async function seedCities(): Promise<void> {
  if ((await City.estimatedDocumentCount()) > 0) return;
  await City.insertMany(
    SEED_CITIES.map((name) => ({
      name,
      nameKey: key(name),
      neighborhoods: name === "Mogadishu" ? [...SEED_MOGADISHU_DISTRICTS] : [],
    }))
  );
  logger.info(`[locations] Added ${SEED_CITIES.length} starting cities`);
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
