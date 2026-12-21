import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/api-server";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Is diiwaangeli — Soo bandhig gurigaaga bilaash | Guryo",
  description:
    "Samee akoon Guryo: kireystayaashu guryo ha raadiyeen, ganacsiyaduna guryahooda kiro iyo iib ah ha soo bandhigeen bilaash. Create a free Guryo account to rent or list a house in Somalia.",
};

export default async function RegisterPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/dashboard");
  }

  return <RegisterForm />;
}
