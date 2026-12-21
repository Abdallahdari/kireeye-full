import type { Metadata } from "next";
import { AboutView } from "./about-view";

export const metadata: Metadata = {
  title: "About Guryo — Finding a home in Somalia, made simple",
  description:
    "Why Guryo exists: the problems with finding a house to rent or buy in Somalia, how Guryo solves them, and who built it.",
};

export default function AboutPage() {
  return <AboutView />;
}
