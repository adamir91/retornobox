"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mensagemAmigavelAuth } from "@/lib/auth/messages";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./form-state";

const credenciaisSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Informe seu e-mail")
      .pipe(z.email("Informe um e-mail válido"))
      .transform((valor) => valor.toLowerCase()),
    senha: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
  })
  .transform(({ email, senha }) => ({ email, password: senha }));

const lojaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome da loja (pelo menos 2 caracteres)")
    .max(120, "O nome da loja deve ter no máximo 120 caracteres"),
});

function primeiroErro(erro: z.ZodError): string {
  return erro.issues[0]?.message ?? "Verifique os dados informados.";
}

function emailDoFormulario(formData: FormData): string {
  const valor = formData.get("email");
  return typeof valor === "string" ? valor.trim() : "";
}

/** Gera um código interno único para a loja, sem depender de entrada do cliente. */
function gerarCodigoLoja(nome: string): string {
  const slug =
    nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "loja";

  return `RB-${slug}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function entrar(_estado: FormState, formData: FormData): Promise<FormState> {
  const email = emailDoFormulario(formData);
  const dados = credenciaisSchema.safeParse({
    email,
    senha: formData.get("senha"),
  });

  if (!dados.success) {
    return { erro: primeiroErro(dados.error), email };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(dados.data);

    if (error) {
      return { erro: mensagemAmigavelAuth(error), email: dados.data.email };
    }
  } catch {
    return {
      erro: "Serviço de autenticação indisponível no momento. Tente novamente.",
      email: dados.data.email,
    };
  }

  redirect("/");
}

export async function cadastrar(_estado: FormState, formData: FormData): Promise<FormState> {
  const email = emailDoFormulario(formData);
  const dados = credenciaisSchema.safeParse({
    email,
    senha: formData.get("senha"),
  });

  if (!dados.success) {
    return { erro: primeiroErro(dados.error), email };
  }

  let sessaoCriada = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp(dados.data);

    if (error) {
      return { erro: mensagemAmigavelAuth(error), email: dados.data.email };
    }

    sessaoCriada = Boolean(data.session);
  } catch {
    return {
      erro: "Serviço de cadastro indisponível no momento. Tente novamente.",
      email: dados.data.email,
    };
  }

  if (!sessaoCriada) {
    return {
      erro: null,
      sucesso:
        "Conta criada! Verifique seu e-mail para confirmar o cadastro e depois clique em Entrar.",
      email: dados.data.email,
    };
  }

  redirect("/");
}

/**
 * Cria a loja do usuário autenticado. `owner_user_id` é definido exclusivamente
 * no servidor a partir de supabase.auth.getUser(), nunca a partir do FormData.
 */
export async function criarLoja(_estado: FormState, formData: FormData): Promise<FormState> {
  const dados = lojaSchema.safeParse({ nome: formData.get("nome") });

  if (!dados.success) {
    return { erro: primeiroErro(dados.error) };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { erro: "Serviço indisponível no momento. Tente novamente." };
  }

  const {
    data: { user },
    error: erroUsuario,
  } = await supabase.auth.getUser();

  if (erroUsuario || !user) {
    return { erro: "Sua sessão expirou. Faça login novamente para continuar." };
  }

  const { data: lojaExistente, error: erroConsulta } = await supabase
    .from("lojas")
    .select("id")
    .eq("owner_user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (erroConsulta) {
    return { erro: "Não foi possível verificar suas lojas. Tente novamente." };
  }

  if (lojaExistente) {
    redirect("/");
  }

  const { error: erroInsercao } = await supabase.from("lojas").insert({
    owner_user_id: user.id,
    nome: dados.data.nome,
    codigo: gerarCodigoLoja(dados.data.nome),
  });

  if (erroInsercao) {
    if (erroInsercao.code === "23505") {
      return {
        erro: "Esta loja já está cadastrada ou o código gerado já está em uso. Tente novamente.",
      };
    }
    return { erro: "Não foi possível cadastrar a loja. Tente novamente em alguns instantes." };
  }

  redirect("/");
}

export async function sair(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
