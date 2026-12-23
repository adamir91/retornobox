import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EtapaLoja } from "./etapa-loja";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Entrar | RetornoBox",
};

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <LoginForm />;
  }

  const { data: loja } = await supabase
    .from("lojas")
    .select("id")
    .eq("owner_user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (loja) {
    redirect("/");
  }

  return <EtapaLoja email={user.email ?? ""} />;
}
