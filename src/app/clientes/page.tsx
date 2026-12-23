import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ErroCarregamento } from "@/app/tela-inicial";
import type {
  AdiamentoItem,
  ClienteItem,
  RetornoItem,
  ServicoItem,
  VeiculoItem,
} from "./dados";
import { ListaClientes } from "./lista-clientes";

export const metadata: Metadata = {
  title: "Clientes | RetornoBox",
};

type ClienteRow = { id: string; nome: string; telefone: string | null; email: string | null };
type VeiculoRow = {
  id: string;
  cliente_id: string;
  placa: string;
  placa_normalizada: string;
  marca: string | null;
  modelo: string | null;
  cor: string | null;
};
type ServicoRow = {
  id: string;
  cliente_id: string;
  veiculo_id: string;
  descricao: string;
  valor: number;
  data_servico: string;
  status: string;
};
type RetornoRow = {
  id: string;
  servico_origem_id: string;
  servico_retorno_id: string | null;
  data_prevista: string;
  adiado_ate: string | null;
  data_contato: string | null;
  status: string;
  criado_em: string;
};
type HistoricoRow = {
  id: string;
  retorno_id: string;
  data_anterior: string;
  data_nova: string;
  motivo: string | null;
  criado_em: string;
};

export default async function ClientesPage() {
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

  const [clientesRes, veiculosRes, servicosRes, retornosRes, historicoRes] = await Promise.all([
    supabase
      .from("clientes")
      .select("id, nome, telefone, email")
      .order("nome", { ascending: true }),
    supabase
      .from("veiculos")
      .select("id, cliente_id, placa, placa_normalizada, marca, modelo, cor")
      .order("placa", { ascending: true }),
    supabase
      .from("servicos")
      .select("id, cliente_id, veiculo_id, descricao, valor, data_servico, status")
      .order("data_servico", { ascending: false }),
    supabase
      .from("retornos")
      .select(
        "id, servico_origem_id, servico_retorno_id, data_prevista, adiado_ate, data_contato, status, criado_em",
      )
      .order("criado_em", { ascending: false }),
    supabase
      .from("retornos_historico")
      .select("id, retorno_id, data_anterior, data_nova, motivo, criado_em")
      .order("data_nova", { ascending: true }),
  ]);

  if (
    clientesRes.error ||
    veiculosRes.error ||
    servicosRes.error ||
    retornosRes.error ||
    historicoRes.error
  ) {
    return <ErroCarregamento />;
  }

  const adiamentosPorRetorno = new Map<string, AdiamentoItem[]>();
  for (const row of (historicoRes.data ?? []) as HistoricoRow[]) {
    const lista = adiamentosPorRetorno.get(row.retorno_id) ?? [];
    lista.push({
      id: row.id,
      data_anterior: row.data_anterior,
      data_nova: row.data_nova,
      motivo: row.motivo,
      criado_em: row.criado_em,
    });
    adiamentosPorRetorno.set(row.retorno_id, lista);
  }

  const retornosPorServico = new Map<string, RetornoItem[]>();
  for (const row of (retornosRes.data ?? []) as RetornoRow[]) {
    const item: RetornoItem = {
      id: row.id,
      status: row.status,
      data_prevista: row.data_prevista,
      adiado_ate: row.adiado_ate,
      data_contato: row.data_contato,
      criado_em: row.criado_em,
      servico_retorno_id: row.servico_retorno_id,
      adiamentos: adiamentosPorRetorno.get(row.id) ?? [],
    };
    const lista = retornosPorServico.get(row.servico_origem_id) ?? [];
    lista.push(item);
    retornosPorServico.set(row.servico_origem_id, lista);
  }

  const servicosPorVeiculo = new Map<string, ServicoItem[]>();
  for (const row of (servicosRes.data ?? []) as ServicoRow[]) {
    const item: ServicoItem = {
      id: row.id,
      descricao: row.descricao,
      valor: Number(row.valor),
      data_servico: row.data_servico,
      status: row.status,
      retornos: retornosPorServico.get(row.id) ?? [],
    };
    const lista = servicosPorVeiculo.get(row.veiculo_id) ?? [];
    lista.push(item);
    servicosPorVeiculo.set(row.veiculo_id, lista);
  }

  const veiculosPorCliente = new Map<string, VeiculoItem[]>();
  for (const row of (veiculosRes.data ?? []) as VeiculoRow[]) {
    const item: VeiculoItem = {
      id: row.id,
      placa: row.placa,
      placa_normalizada: row.placa_normalizada,
      marca: row.marca,
      modelo: row.modelo,
      cor: row.cor,
      servicos: servicosPorVeiculo.get(row.id) ?? [],
    };
    const lista = veiculosPorCliente.get(row.cliente_id) ?? [];
    lista.push(item);
    veiculosPorCliente.set(row.cliente_id, lista);
  }

  const clientes: ClienteItem[] = ((clientesRes.data ?? []) as ClienteRow[]).map((row) => ({
    id: row.id,
    nome: row.nome,
    telefone: row.telefone,
    email: row.email,
    veiculos: veiculosPorCliente.get(row.id) ?? [],
  }));

  return <ListaClientes clientes={clientes} />;
}
