// The site's public address, used in the sitemap, canonical links and social
// previews. Set NEXT_PUBLIC_SITE_URL to the real domain (e.g. https://guryo.so) in production.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

// What people type into Google; used in the page metadata.
export const SEO_KEYWORDS = [
  "Guryo",
  "Guryo kiro",
  "guri kiro ah",
  "guryo kiro ah",
  "guri kiro",
  "kiro guri",
  "guri kirada",
  "kireysi guri",
  "aqal kiro ah",
  "guri iib ah",
  "guryo iib ah",
  "guri iibsi",
  "raadi guri",
  "guri kiro ah Muqdisho",
  "guryo kiro Muqdisho",
  "kiro guryo Muqdisho",
  "guri kiro ah Hargeysa",
  "guryo kiro Hargeysa",
  "guri kiro ah Garoowe",
  "guri kiro ah Kismaayo",
  "guri kiro ah Boosaaso",
  "guri kiro ah Gaalkacyo",
  "guri kiro ah Baydhabo",
  "guri kiro ah Burco",
  "guri iib ah Muqdisho",
  "guri iib ah Hargeysa",
  "houses for rent in Somalia",
  "house for rent Mogadishu",
  "apartments for rent Mogadishu",
  "Hargeisa houses for rent",
  "Garowe houses for rent",
  "Somali houses for rent",
  "renting houses in Somalia",
  "houses for sale Somalia",
  "Somalia real estate",
];

// Public contact details shown in the footer and on /contact.
export const SITE_CONTACT = {
  email: "abdallahabdirisaaq@gmail.com",
  phone: "+252 77 221 0296",
  whatsapp: "252772210296",
  address: "Maka Al-Mukarama Road, Hodan, Mogadishu",
} as const;

// Developer credit shown in the footer.
export const SITE_DEVELOPER = {
  name: "dheere.dev",
  url: "https://dheere.dev",
} as const;

// Cities featured in the navbar and footer (should match names on the admin Locations list).
export const POPULAR_CITIES = ["Mogadishu", "Hargeisa", "Garowe", "Kismayo", "Bosaso", "Baidoa"] as const;
