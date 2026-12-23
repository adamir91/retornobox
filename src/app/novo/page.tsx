import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hojeSP } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { ErroCarregamento } from "@/app/tela-inicial";
import type { ClienteExistente, OpcoesNovoAtendimento, VeiculoExistente } from "./dados";
import { FormularioAtendimento } from "./formulario-atendimento";

export const metadata: Metadata = {
  title: "Novo atendimento | RetornoBox",
};

export default async function NovoAtendimentoPage({
  searchParams,
}: {
  searchParams: Promise<{ cliente_id?: string | string[]; veiculo_id?: string | string[] }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: loja } = await supabase
    .from("lojas")
    .select("id, nome")
    .eq("owner_user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!loja) {
    redirect("/login");
  }

  const [clientesRes, veiculosRes] = await Promise.all([
    supabase.from("clientes").select("id, nome, telefone").order("nome", { ascending: true }),
    supabase
      .from("veiculos")
      .select("id, cliente_id, placa, marca, modelo, cor")
      .order("placa", { ascending: true }),
  ]);

  if (clientesRes.error || veiculosRes.error) {
    return <ErroCarregamento />;
  }

  const clientes = (clientesRes.data ?? []) as ClienteExistente[];
  const veiculos = (veiculosRes.data ?? []) as VeiculoExistente[];

  const uuidSchema = z.uuid();
  const clienteParam = typeof params.cliente_id === "string" ? params.cliente_id : "";
  const veiculoParam = typeof params.veiculo_id === "string" ? params.veiculo_id : "";
  const clienteValido = uuidSchema.safeParse(clienteParam);
  const veiculoValido = uuidSchema.safeParse(veiculoParam);

  const preselecao =
    clienteValido.success && clientes.some((c) => c.id === clienteValido.data)
      ? {
          clienteId: clienteValido.data,
          veiculoId:
            veiculoValido.success &&
            veiculos.some(
              (v) => v.id === veiculoValido.data && v.cliente_id === clienteValido.data,
            )
              ? veiculoValido.data
              : null,
        }
      : null;

  const opcoes: OpcoesNovoAtendimento = {
    lojaNome: loja.nome,
    hoje: hojeSP(),
    clientes,
    veiculos,
  };

  return <FormularioAtendimento opcoes={opcoes} preselecao={preselecao} />;
}
