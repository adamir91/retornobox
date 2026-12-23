"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hojeSP } from "@/lib/dates";
import { interpretarValorMonetario } from "@/lib/format";
import { atendimentoSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { type EstadoAtendimento, type ModoCliente, valorTexto } from "./estado";

const FALHA_GERAL =
  "Não foi possível registrar o atendimento. Verifique os dados e tente novamente.";

const MENSAGENS_RPC: Record<string, string> = {
  "Loja não resolvida para o usuário autenticado":
    "Não foi possível identificar sua loja. Faça login novamente.",
  "Loja inativa ou inexistente": "Sua loja não está ativa. Contate o administrador.",
  "Cliente não encontrado nesta loja": "Cliente não encontrado nesta loja. Selecione outro.",
  "Descrição do serviço é obrigatória": "Informe a descrição do serviço.",
  "Chave de idempotência é obrigatória": "Recarregue a página e tente novamente.",
  "Data prevista de retorno é obrigatória": "Informe a data prevista de retorno.",
  "Valor do serviço não pode ser negativo": "O valor do serviço não pode ser negativo.",
  "Nome do cliente é obrigatório": "Informe o nome do cliente.",
  "Placa inválida": "Placa inválida. Use o formato ABC1234 ou ABC1D23.",
};

function mensagemRpc(mensagem: string | undefined): string {
  return (mensagem && MENSAGENS_RPC[mensagem.trim()]) || FALHA_GERAL;
}

/** Registra cliente/veículo/serviço/retorno via RPC registrar_atendimento. */
export async function registrarAtendimento(
  _estado: EstadoAtendimento,
  formData: FormData,
): Promise<EstadoAtendimento> {
  const modo: ModoCliente = valorTexto(formData, "modo") === "existente" ? "existente" : "novo";
  const valores: EstadoAtendimento = {
    erro: null,
    modo,
    cliente_id: valorTexto(formData, "cliente_id"),
    cliente_nome: valorTexto(formData, "cliente_nome"),
    cliente_telefone: valorTexto(formData, "cliente_telefone"),
    placa: valorTexto(formData, "placa"),
    veiculo_marca: valorTexto(formData, "veiculo_marca"),
    veiculo_modelo: valorTexto(formData, "veiculo_modelo"),
    veiculo_cor: valorTexto(formData, "veiculo_cor"),
    servico_descricao: valorTexto(formData, "servico_descricao"),
    valor: valorTexto(formData, "valor"),
    data_servico: valorTexto(formData, "data_servico"),
    data_prevista: valorTexto(formData, "data_prevista"),
  };

  const textoValor = valores.valor ?? "";
  const valorNumerico = interpretarValorMonetario(textoValor);
  if (textoValor.trim() !== "" && !Number.isFinite(valorNumerico)) {
    return { ...valores, erro: "Informe um valor válido em reais (ex.: 150,00)." };
  }

  const dados = atendimentoSchema.safeParse({
    cliente_id: modo === "existente" ? valores.cliente_id || undefined : undefined,
    cliente_nome: modo === "novo" ? valores.cliente_nome || undefined : undefined,
    cliente_telefone: modo === "novo" ? valores.cliente_telefone : "",
    placa: valores.placa,
    veiculo_marca: valores.veiculo_marca,
    veiculo_modelo: valores.veiculo_modelo,
    veiculo_cor: valores.veiculo_cor,
    servico_descricao: valores.servico_descricao,
    valor: valorNumerico,
    data_servico: valores.data_servico || hojeSP(),
    data_prevista: valores.data_prevista,
    idempotency_key: valorTexto(formData, "idempotency_key"),
  });

  if (!dados.success) {
    return {
      ...valores,
      erro: dados.error.issues[0]?.message ?? "Verifique os dados informados.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: erroAuth,
    } = await supabase.auth.getUser();

    if (erroAuth || !user) {
      return { ...valores, erro: "Sua sessão expirou. Faça login novamente." };
    }

    const { error } = await supabase.rpc("registrar_atendimento", {
      p_cliente_id: dados.data.cliente_id ?? null,
      p_cliente_nome: dados.data.cliente_nome ?? null,
      p_cliente_telefone: dados.data.cliente_telefone ?? null,
      p_cliente_email: dados.data.cliente_email ?? null,
      p_placa: dados.data.placa,
      p_veiculo_marca: dados.data.veiculo_marca ?? null,
      p_veiculo_modelo: dados.data.veiculo_modelo ?? null,
      p_veiculo_cor: dados.data.veiculo_cor ?? null,
      p_servico_descricao: dados.data.servico_descricao,
      p_valor: dados.data.valor ?? null,
      p_data_servico: dados.data.data_servico ?? null,
      p_data_prevista: dados.data.data_prevista,
      p_idempotency_key: dados.data.idempotency_key,
    });

    if (error) {
      if (error.code === "23505") {
        return {
          ...valores,
          erro: "Esta placa já está vinculada a outro cliente nesta loja. Confira os dados.",
        };
      }
      return { ...valores, erro: mensagemRpc(error.message) };
    }
  } catch {
    return { ...valores, erro: FALHA_GERAL };
  }

  revalidatePath("/");
  redirect("/?sucesso=atendimento");
}
