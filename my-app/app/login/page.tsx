import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api-server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Gal — Guryo | Log in",
  description:
    "Gal akoonkaaga Guryo si aad u maamusho guryahaaga kiro iyo iib ah. Log in to your Guryo account.",
};

export default async function LoginPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/dashboard");
  }

  return <LoginForm />;
}
