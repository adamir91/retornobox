import { redirect } from "next/navigation";
import { calcularDataVencimento, fimMesSP, hojeSP, inicioMesSP } from "@/lib/dates";
import { formatarDataBR } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { gerarLinkWhatsApp } from "@/lib/whatsapp";
import type { DadosTelaInicial, RetornoCardData, SecoesRetornos } from "./dados";
import { ErroCarregamento, TelaInicial } from "./tela-inicial";

type RetornoRow = {
  id: string;
  status: "pendente" | "contatado";
  cliente_id: string;
  veiculo_id: string;
  servico_origem_id: string;
  data_prevista: string;
  adiado_ate: string | null;
  data_contato: string | null;
};

type Mapas = {
  clientes: Map<string, { nome: string; telefone: string | null }>;
  veiculos: Map<string, { placa: string; marca: string | null; modelo: string | null }>;
  servicos: Map<string, { descricao: string; valor: number }>;
};

function montarCartao(row: RetornoRow, mapas: Mapas, lojaNome: string): RetornoCardData {
  const cliente = mapas.clientes.get(row.cliente_id);
  const veiculo = mapas.veiculos.get(row.veiculo_id);
  const servico = mapas.servicos.get(row.servico_origem_id);
  const dataAlvo = row.adiado_ate ?? row.data_prevista;

  const nomeCliente = cliente?.nome?.trim() || "cliente";
  const placa = veiculo?.placa?.trim() || "veículo";
  const mensagem = `Olá, ${nomeCliente}! Aqui é da ${lojaNome}. Passando para confirmar o retorno do veículo ${placa}, previsto para ${formatarDataBR(dataAlvo)}. Podemos agendar?`;

  let whatsappUrl: string | null = null;
  if (cliente?.telefone) {
    try {
      whatsappUrl = gerarLinkWhatsApp(cliente.telefone, mensagem);
    } catch {
      whatsappUrl = null;
    }
  }

  const veiculoResumo = [veiculo?.marca, veiculo?.modelo].filter(Boolean).join(" ").trim();

  return {
    id: row.id,
    status: row.status,
    clienteNome: nomeCliente,
    telefone: cliente?.telefone ?? null,
    placa,
    veiculoResumo,
    servicoDescricao: servico?.descricao ?? "Serviço não informado",
    servicoValor: Number(servico?.valor ?? 0),
    dataPrevista: row.data_prevista,
    adiadoAte: row.adiado_ate,
    dataAlvo,
    dataContato: row.data_contato,
    whatsappUrl,
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sucesso?: string | string[] }>;
}) {
  const params = await searchParams;
  const hoje = hojeSP();
  const inicioMes = inicioMesSP();
  const fimMes = fimMesSP();
  // America/Sao_Paulo é UTC-3 fixo desde 2019 (sem horário de verão).
  const inicioMesUTC = `${inicioMes}T03:00:00.000Z`;
  const fimMesExclusivoUTC = `${calcularDataVencimento(fimMes, 1)}T03:00:00.000Z`;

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

  const [retornosRes, clientesRes, veiculosRes, conversoesRes] = await Promise.all([
    supabase
      .from("retornos")
      .select(
        "id, status, cliente_id, veiculo_id, servico_origem_id, data_prevista, adiado_ate, data_contato",
      )
      .in("status", ["pendente", "contatado"])
      .order("data_prevista", { ascending: true }),
    supabase.from("clientes").select("id, nome, telefone"),
    supabase.from("veiculos").select("id, placa, marca, modelo"),
    supabase
      .from("retornos")
      .select("cliente_id, servico_retorno_id")
      .not("servico_retorno_id", "is", null)
      .gte("criado_em", inicioMesUTC)
      .lt("criado_em", fimMesExclusivoUTC),
  ]);

  if (retornosRes.error || clientesRes.error || veiculosRes.error || conversoesRes.error) {
    return <ErroCarregamento />;
  }

  const retornos = (retornosRes.data ?? []) as RetornoRow[];
  // Cada linha de conversão (converter_retorno) cria um novo retorno com
  // servico_retorno_id preenchido e o novo serviço associado.
  const conversoes = (conversoesRes.data ?? []) as Array<{
    cliente_id: string;
    servico_retorno_id: string | null;
  }>;

  const clientesRecuperados = new Set<string>();
  const idsServicosRecuperados = new Set<string>();
  const idsServicosNecessarios = new Set<string>();

  for (const row of retornos) {
    idsServicosNecessarios.add(row.servico_origem_id);
  }
  for (const conversao of conversoes) {
    clientesRecuperados.add(conversao.cliente_id);
    if (conversao.servico_retorno_id) {
      idsServicosRecuperados.add(conversao.servico_retorno_id);
      idsServicosNecessarios.add(conversao.servico_retorno_id);
    }
  }

  const servicosRes =
    idsServicosNecessarios.size > 0
      ? await supabase
          .from("servicos")
          .select("id, descricao, valor")
          .in("id", [...idsServicosNecessarios])
      : { data: [], error: null };

  if (servicosRes.error) {
    return <ErroCarregamento />;
  }

  const mapas: Mapas = {
    clientes: new Map(
      (clientesRes.data ?? []).map((c: { id: string; nome: string; telefone: string | null }) => [
        c.id,
        { nome: c.nome, telefone: c.telefone },
      ]),
    ),
    veiculos: new Map(
      (veiculosRes.data ?? []).map(
        (v: { id: string; placa: string; marca: string | null; modelo: string | null }) => [
          v.id,
          { placa: v.placa, marca: v.marca, modelo: v.modelo },
        ],
      ),
    ),
    servicos: new Map(
      (servicosRes.data ?? []).map((s: { id: string; descricao: string; valor: number }) => [
        s.id,
        { descricao: s.descricao, valor: Number(s.valor) },
      ]),
    ),
  };

  const secoes: SecoesRetornos = { atrasados: [], hoje: [], contatados: [] };
  const clientesPendentesHoje = new Set<string>();

  for (const row of retornos) {
    const dataAlvo = row.adiado_ate ?? row.data_prevista;
    const cartao = montarCartao(row, mapas, loja.nome);

    if (row.status === "pendente") {
      if (dataAlvo < hoje) {
        secoes.atrasados.push(cartao);
        clientesPendentesHoje.add(row.cliente_id);
      } else if (dataAlvo === hoje) {
        secoes.hoje.push(cartao);
        clientesPendentesHoje.add(row.cliente_id);
      }
    } else if (row.status === "contatado") {
      secoes.contatados.push(cartao);
    }
  }

  const porDataAlvo = (a: RetornoCardData, b: RetornoCardData) =>
    a.dataAlvo.localeCompare(b.dataAlvo);
  secoes.atrasados.sort(porDataAlvo);
  secoes.hoje.sort(porDataAlvo);
  secoes.contatados.sort(porDataAlvo);

  let faturamentoRecuperadoMes = 0;
  for (const id of idsServicosRecuperados) {
    faturamentoRecuperadoMes += mapas.servicos.get(id)?.valor ?? 0;
  }

  const dados: DadosTelaInicial = {
    lojaNome: loja.nome,
    hoje,
    inicioMes,
    fimMes,
    indicadores: {
      pendentesHoje: clientesPendentesHoje.size,
      recuperadosMes: clientesRecuperados.size,
      faturamentoRecuperadoMes,
    },
    secoes,
  };

  return (
    <TelaInicial
      dados={dados}
      avisoSucesso={
        params.sucesso === "atendimento"
          ? "Atendimento registrado com sucesso! Retorno agendado."
          : null
      }
    />
  );
}
