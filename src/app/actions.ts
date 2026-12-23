"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { calcularDataVencimento } from "@/lib/dates";
import { interpretarValorMonetario } from "@/lib/format";
import { conversaoSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { AcaoRetornoState } from "./estado-acoes";

const FALHA_GERAL =
  "Não foi possível concluir a operação. Tente novamente em alguns instantes.";

const uuidSchema = z.uuid("Identificador do retorno inválido.");

const MENSAGENS_RPC: Record<string, string> = {
  "Loja não resolvida para o usuário autenticado":
    "Não foi possível identificar sua loja. Faça login novamente.",
  "Loja inativa ou inexistente": "Sua loja não está ativa. Contate o administrador.",
  "Retorno não encontrado nesta loja": "Este retorno não foi encontrado na sua loja.",
  "Somente retornos pendentes ou contatados podem ser convertidos":
    "Este retorno não pode mais ser convertido.",
  "Somente retornos pendentes ou contatados podem ser adiados":
    "Este retorno não pode mais ser adiado.",
};

function mensagemDominio(mensagem: string | undefined): string {
  return (mensagem && MENSAGENS_RPC[mensagem.trim()]) || FALHA_GERAL;
}

type RetornoRow = {
  id: string;
  status: string;
  data_prevista: string;
  adiado_ate: string | null;
};

async function buscarRetorno(
  supabase: Awaited<ReturnType<typeof createClient>>,
  retornoId: string,
): Promise<{ retorno: RetornoRow | null; erro: boolean }> {
  const { data, error } = await supabase
    .from("retornos")
    .select("id, status, data_prevista, adiado_ate")
    .eq("id", retornoId)
    .limit(1)
    .maybeSingle();

  return { retorno: (data as RetornoRow | null) ?? null, erro: Boolean(error) };
}

/** Marca o envio da mensagem como confirmado (status contatado + data_contato). */
export async function confirmarEnvio(retornoId: string): Promise<AcaoRetornoState> {
  const id = uuidSchema.safeParse(retornoId);
  if (!id.success) {
    return { ok: false, erro: "Retorno inválido. Atualize a tela e tente novamente." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: erroAuth,
    } = await supabase.auth.getUser();
    if (erroAuth || !user) {
      return { ok: false, erro: "Sua sessão expirou. Faça login novamente." };
    }

    const { retorno, erro } = await buscarRetorno(supabase, id.data);
    if (erro) return { ok: false, erro: FALHA_GERAL };
    if (!retorno) return { ok: false, erro: "Este retorno não foi encontrado na sua loja." };
    if (retorno.status !== "pendente") {
      return { ok: false, erro: "Este retorno já foi confirmado ou encerrado." };
    }

    const { error } = await supabase
      .from("retornos")
      .update({ status: "contatado", data_contato: new Date().toISOString() })
      .eq("id", id.data)
      .eq("status", "pendente");

    if (error) return { ok: false, erro: FALHA_GERAL };
  } catch {
    return { ok: false, erro: FALHA_GERAL };
  }

  revalidatePath("/");
  return { ok: true, erro: null, mensagem: "Envio confirmado! Retorno movido para contatados." };
}

/** Adia o retorno em 7 dias a partir de adiado_ate (ou data_prevista), via RPC. */
export async function adiarSeteDias(retornoId: string): Promise<AcaoRetornoState> {
  const id = uuidSchema.safeParse(retornoId);
  if (!id.success) {
    return { ok: false, erro: "Retorno inválido. Atualize a tela e tente novamente." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: erroAuth,
    } = await supabase.auth.getUser();
    if (erroAuth || !user) {
      return { ok: false, erro: "Sua sessão expirou. Faça login novamente." };
    }

    const { retorno, erro } = await buscarRetorno(supabase, id.data);
    if (erro) return { ok: false, erro: FALHA_GERAL };
    if (!retorno) return { ok: false, erro: "Este retorno não foi encontrado na sua loja." };
    if (retorno.status !== "pendente" && retorno.status !== "contatado") {
      return { ok: false, erro: "Este retorno não pode mais ser adiado." };
    }

    const dataBase = retorno.adiado_ate ?? retorno.data_prevista;
    const novoPrazo = calcularDataVencimento(dataBase, 7);

    const { error } = await supabase.rpc("adiar_retorno", {
      p_retorno_id: id.data,
      p_adiar_ate: novoPrazo,
      p_motivo: "Adiamento de 7 dias pela tela principal",
    });

    if (error) return { ok: false, erro: mensagemDominio(error.message) };
  } catch {
    return { ok: false, erro: FALHA_GERAL };
  }

  revalidatePath("/");
  return { ok: true, erro: null, mensagem: "Retorno adiado em 7 dias." };
}

/** Altera o status para ignorado após confirmação no cliente. */
export async function ignorarRetorno(retornoId: string): Promise<AcaoRetornoState> {
  const id = uuidSchema.safeParse(retornoId);
  if (!id.success) {
    return { ok: false, erro: "Retorno inválido. Atualize a tela e tente novamente." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: erroAuth,
    } = await supabase.auth.getUser();
    if (erroAuth || !user) {
      return { ok: false, erro: "Sua sessão expirou. Faça login novamente." };
    }

    const { retorno, erro } = await buscarRetorno(supabase, id.data);
    if (erro) return { ok: false, erro: FALHA_GERAL };
    if (!retorno) return { ok: false, erro: "Este retorno não foi encontrado na sua loja." };
    if (retorno.status !== "pendente" && retorno.status !== "contatado") {
      return { ok: false, erro: "Este retorno já foi encerrado." };
    }

    const { error } = await supabase
      .from("retornos")
      .update({ status: "ignorado" })
      .eq("id", id.data);

    if (error) return { ok: false, erro: FALHA_GERAL };
  } catch {
    return { ok: false, erro: FALHA_GERAL };
  }

  revalidatePath("/");
  return { ok: true, erro: null, mensagem: "Retorno ignorado." };
}

/** Registra a conversão do retorno via RPC, com idempotency_key gerada no cliente. */
export async function converterRetorno(
  _estado: AcaoRetornoState,
  formData: FormData,
): Promise<AcaoRetornoState> {
  const dados = conversaoSchema.safeParse({
    retorno_id: formData.get("retorno_id"),
    servico_descricao: formData.get("servico_descricao"),
    valor: interpretarValorMonetario(String(formData.get("valor") ?? "")),
    data_servico: String(formData.get("data_servico") ?? "").trim() || undefined,
    data_prevista: formData.get("data_prevista"),
    idempotency_key: formData.get("idempotency_key"),
  });

  if (!dados.success) {
    return { ok: false, erro: dados.error.issues[0]?.message ?? "Verifique os dados informados." };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: erroAuth,
    } = await supabase.auth.getUser();
    if (erroAuth || !user) {
      return { ok: false, erro: "Sua sessão expirou. Faça login novamente." };
    }

    const { error } = await supabase.rpc("converter_retorno", {
      p_retorno_id: dados.data.retorno_id,
      p_servico_descricao: dados.data.servico_descricao,
      p_idempotency_key: dados.data.idempotency_key,
      p_data_prevista: dados.data.data_prevista,
      p_valor: dados.data.valor ?? null,
      p_data_servico: dados.data.data_servico ?? null,
    });

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          erro: "Este retorno já foi registrado. Atualize a tela para ver o novo agendamento.",
        };
      }
      return { ok: false, erro: mensagemDominio(error.message) };
    }
  } catch {
    return { ok: false, erro: FALHA_GERAL };
  }

  revalidatePath("/");
  return {
    ok: true,
    erro: null,
    mensagem: "Retorno convertido! Novo serviço e próximo prazo registrados.",
  };
}
