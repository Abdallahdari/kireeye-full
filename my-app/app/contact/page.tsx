import type { Metadata } from "next";
import { ContactView } from "./contact-view";

export const metadata: Metadata = {
  title: "Nala soo xiriir — Guryo | Contact us",
  description:
    "Su'aalo ku saabsan kiraysiga ama soo bandhigista guri? Nala soo xiriir. Questions about renting or listing a property? Get in touch with the Guryo team.",
};

export default function ContactPage() {
  return <ContactView />;
}
