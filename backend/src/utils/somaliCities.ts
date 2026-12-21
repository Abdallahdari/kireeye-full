// The starting list of cities and their neighborhoods. On first start, when the
// cities collection is empty, these are copied into the database; after that
// admins (and business accounts, through their listings) manage them.
export const SEED_NEIGHBORHOODS: Record<string, string[]> = {
  // Banadir's 20 districts (Gubadley, Darussalam and Garasbaley added by decree, May 2024).
  Mogadishu: [
    "Abdiaziz",
    "Bondhere",
    "Darussalam",
    "Daynile",
    "Dharkenley",
    "Garasbaley",
    "Gubadley",
    "Hamar Jajab",
    "Hamar Weyne",
    "Hawl-Wadaag",
    "Heliwaa",
    "Hodan",
    "Kaaraan",
    "Kaxda",
    "Shangani",
    "Shibis",
    "Waberi",
    "Wadajir",
    "Wardhigley",
    "Yaqshid",
  ],
  Afgooye: [],
  Baidoa: ["Berdale", "Hanano", "Horseed", "Isha", "Salaamey", "Towfiiq", "Wadajir"],
  Balcad: [],
  Beledweyne: ["Bundaweyn", "Ceel Jaale", "Hawo Tako", "Koshin"],
  Berbera: [],
  Borama: [],
  Bosaso: ["Ajuuraan", "Biyo Kulule", "Dayaha", "Laag", "Tuurjaale"],
  Burao: [],
  Dhusamareb: [],
  Erigavo: [],
  Galkayo: ["Garsoor", "Horumar", "Israac", "Wadajir"],
  Garowe: ["Halgan", "Hantiwadaag", "Hodan", "Horseed", "Kowda August", "Waberi", "Wadajir"],
  Hargeisa: [
    "26 June",
    "31 May",
    "Ahmed Dhagah",
    "Ga'an Libah",
    "Ibrahim Koodbuur",
    "Mo'alim Harun",
    "Mohamed Mooge",
    "Mohamoud Haybe",
  ],
  Jowhar: [],
  Kismayo: ["Calanley", "Fanoole", "Farjano", "Gulwade", "Shaqaalaha"],
  "Las Anod": [],
  Marka: [],
};

export const SEED_CITIES = Object.keys(SEED_NEIGHBORHOODS);

/**
 * Bump this when SEED_NEIGHBORHOODS gains names that should also reach a database
 * that already has cities. Each version is applied once and only adds missing
 * names, so a neighborhood an admin later removes doesn't come back on restart.
 */
export const NEIGHBORHOODS_VERSION = "2026-12-neighborhoods";
