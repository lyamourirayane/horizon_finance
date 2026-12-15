import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a free Horizon account to sync your budget across devices.",
};

export default function SignUpPage() {
  return <SignUpForm />;
}
