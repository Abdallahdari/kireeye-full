import type { Metadata } from "next";
import { AboutView } from "./about-view";

export const metadata: Metadata = {
  title: "Nagu saabsan Guryo — Raadinta guri kiro ah oo fudud | About Guryo",
  description:
    "Sababta aan u dhisnay Guryo: dhibaatooyinka raadinta guri kiro ah ama iib ah ee Soomaaliya iyo sida aan u xallinnay. Why Guryo exists, how it makes finding a house to rent in Somalia simple, and who built it.",
};

export default function AboutPage() {
  return <AboutView />;
}
