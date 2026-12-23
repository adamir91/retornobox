"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatarDataBR, formatarDataHoraBR, formatarMoedaBR } from "@/lib/format";
import { BottomNav } from "@/app/bottom-nav";
import { sair } from "@/app/login/actions";
import { adiarSeteDias, confirmarEnvio } from "./actions";
import type { DadosTelaInicial, RetornoCardData, SecoesRetornos } from "./dados";
import { ModalConfirmarIgnorar, ModalConverterRetorno } from "./modais-retorno";

type Feedback = { tipo: "sucesso" | "erro"; texto: string };
type ModalAberto = { tipo: "converter" | "ignorar"; retorno: RetornoCardData };

const BOTAO_BASE =
  "flex min-h-11 items-center justify-center rounded-xl px-3 py-2.5 text-center text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50";

export function ErroCarregamento() {
  const router = useRouter();
  const [atualizando, iniciar] = useTransition();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Não foi possível carregar a tela</h1>
        <p className="mt-2 text-sm text-slate-600">
          Verifique sua conexão e tente novamente. Se o problema continuar, atualize a página.
        </p>
        <button
          type="button"
          disabled={atualizando}
          onClick={() => iniciar(() => router.refresh())}
          className={`${BOTAO_BASE} mt-5 w-full bg-indigo-600 text-white hover:bg-indigo-700`}
        >
          {atualizando ? "Carregando..." : "Tentar novamente"}
        </button>
        <form action={sair} className="mt-3">
          <button
            type="submit"
            className="text-sm font-medium text-slate-500 underline underline-offset-2"
          >
            Sair da conta
          </button>
        </form>
      </div>
    </main>
  );
}

function CartaoIndicador({
  titulo,
  valor,
  subtitulo,
  destaque,
}: {
  titulo: string;
  valor: string;
  subtitulo: string;
  destaque?: "atencao" | "positivo";
}) {
  const cor =
    destaque === "atencao"
      ? "text-amber-700"
      : destaque === "positivo"
        ? "text-emerald-700"
        : "text-slate-900";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className={`mt-2 text-3xl font-bold tracking-tight ${cor}`}>{valor}</p>
      <p className="mt-1 text-xs text-slate-500">{subtitulo}</p>
    </div>
  );
}

function CartaoRetorno({
  retorno,
  processando,
  aoConfirmarEnvio,
  aoAdiar,
  aoAbrirConverter,
  aoAbrirIgnorar,
}: {
  retorno: RetornoCardData;
  processando: boolean;
  aoConfirmarEnvio: (id: string) => void;
  aoAdiar: (id: string) => void;
  aoAbrirConverter: (retorno: RetornoCardData) => void;
  aoAbrirIgnorar: (retorno: RetornoCardData) => void;
}) {
  const pendente = retorno.status === "pendente";

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-base font-semibold text-slate-900">{retorno.clienteNome}</h4>
          <p className="mt-0.5 text-sm text-slate-600">
            {retorno.placa}
            {retorno.veiculoResumo ? ` · ${retorno.veiculoResumo}` : ""}
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            pendente
              ? "bg-amber-50 text-amber-800"
              : "bg-indigo-50 text-indigo-800"
          }`}
        >
          {pendente ? "Pendente" : "Contatado"}
        </span>
      </div>

      <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
        <p>
          <span className="text-slate-500">Serviço:</span> {retorno.servicoDescricao}
          {retorno.servicoValor > 0 ? ` · ${formatarMoedaBR(retorno.servicoValor)}` : ""}
        </p>
        <p>
          <span className="text-slate-500">Data prevista:</span>{" "}
          {formatarDataBR(retorno.dataPrevista)}
          {retorno.adiadoAte ? (
            <>
              {" "}
              · <span className="text-slate-500">Adiado para:</span>{" "}
              <span className="font-medium text-amber-800">
                {formatarDataBR(retorno.adiadoAte)}
              </span>
            </>
          ) : null}
        </p>
        {retorno.dataContato ? (
          <p>
            <span className="text-slate-500">Contatado em:</span>{" "}
            {formatarDataHoraBR(retorno.dataContato)}
          </p>
        ) : null}
        {retorno.telefone ? (
          <p>
            <span className="text-slate-500">Telefone:</span> {retorno.telefone}
          </p>
        ) : (
          <p className="text-xs text-slate-400">Sem telefone cadastrado</p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {retorno.whatsappUrl ? (
          <a
            href={retorno.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BOTAO_BASE} bg-emerald-600 text-white hover:bg-emerald-700`}
          >
            Abrir WhatsApp
          </a>
        ) : (
          <button
            type="button"
            disabled
            title="Cadastre um telefone válido para abrir o WhatsApp"
            className={`${BOTAO_BASE} bg-slate-100 text-slate-400`}
          >
            Abrir WhatsApp (sem telefone)
          </button>
        )}

        {pendente ? (
          <button
            type="button"
            disabled={processando}
            onClick={() => aoConfirmarEnvio(retorno.id)}
            className={`${BOTAO_BASE} bg-indigo-600 text-white hover:bg-indigo-700`}
          >
            {processando ? "Processando..." : "Confirmar envio"}
          </button>
        ) : null}

        <button
          type="button"
          disabled={processando}
          onClick={() => aoAdiar(retorno.id)}
          className={`${BOTAO_BASE} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}
        >
          {processando ? "Processando..." : "Adiar +7 dias"}
        </button>

        <button
          type="button"
          disabled={processando}
          onClick={() => aoAbrirConverter(retorno)}
          className={`${BOTAO_BASE} border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}
        >
          Registrar retorno convertido
        </button>

        <button
          type="button"
          disabled={processando}
          onClick={() => aoAbrirIgnorar(retorno)}
          className={`${BOTAO_BASE} border border-red-200 bg-white text-red-700 hover:bg-red-50 sm:col-span-2`}
        >
          Ignorar
        </button>
      </div>
    </article>
  );
}

function Secao({
  titulo,
  descricao,
  vazia,
  itens,
  processandoId,
  aoConfirmarEnvio,
  aoAdiar,
  aoAbrirConverter,
  aoAbrirIgnorar,
}: {
  titulo: string;
  descricao: string;
  vazia: string;
  itens: RetornoCardData[];
  processandoId: string | null;
  aoConfirmarEnvio: (id: string) => void;
  aoAdiar: (id: string) => void;
  aoAbrirConverter: (retorno: RetornoCardData) => void;
  aoAbrirIgnorar: (retorno: RetornoCardData) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-base font-semibold text-slate-900">{titulo}</h3>
        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          {itens.length}
        </span>
      </div>
      <p className="text-xs text-slate-500">{descricao}</p>

      {itens.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-center text-sm text-slate-500">
          {vazia}
        </div>
      ) : (
        <div className="space-y-3">
          {itens.map((retorno) => (
            <CartaoRetorno
              key={retorno.id}
              retorno={retorno}
              processando={processandoId === retorno.id}
              aoConfirmarEnvio={aoConfirmarEnvio}
              aoAdiar={aoAdiar}
              aoAbrirConverter={aoAbrirConverter}
              aoAbrirIgnorar={aoAbrirIgnorar}
            />
          ))}
        </div>
      )}
    </section>
  );
}

const SECOES: Array<{
  chave: keyof SecoesRetornos;
  titulo: string;
  descricao: string;
  vazia: string;
}> = [
  {
    chave: "atrasados",
    titulo: "Atrasados",
    descricao: "Retornos pendentes com prazo anterior a hoje",
    vazia: "Nenhum retorno atrasado.",
  },
  {
    chave: "hoje",
    titulo: "Previstos para hoje",
    descricao: "Retornos pendentes com prazo para hoje",
    vazia: "Nenhum retorno previsto para hoje.",
  },
  {
    chave: "contatados",
    titulo: "Contatados aguardando retorno",
    descricao: "Clientes já contatados, aguardando o retorno",
    vazia: "Nenhum cliente contatado aguardando retorno.",
  },
];

export function TelaInicial({
  dados,
  avisoSucesso = null,
}: {
  dados: DadosTelaInicial;
  avisoSucesso?: string | null;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [processandoId, setProcessandoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(
    avisoSucesso ? { tipo: "sucesso", texto: avisoSucesso } : null,
  );
  const [modal, setModal] = useState<ModalAberto | null>(null);

  const executarAcao = useCallback(
    (id: string, acao: () => Promise<{ ok: boolean; erro: string | null; mensagem?: string | null }>) => {
      setFeedback(null);
      setProcessandoId(id);
      iniciar(async () => {
        try {
          const resultado = await acao();
          if (resultado.ok) {
            setFeedback({ tipo: "sucesso", texto: resultado.mensagem ?? "Operação concluída." });
            router.refresh();
          } else {
            setFeedback({
              tipo: "erro",
              texto: resultado.erro ?? "Não foi possível concluir a operação. Tente novamente.",
            });
          }
        } catch {
          setFeedback({
            tipo: "erro",
            texto: "Não foi possível concluir a operação. Tente novamente.",
          });
        } finally {
          setProcessandoId(null);
        }
      });
    },
    [router],
  );

  const aoConfirmarEnvio = useCallback(
    (id: string) => executarAcao(id, () => confirmarEnvio(id)),
    [executarAcao],
  );

  const aoAdiar = useCallback(
    (id: string) => executarAcao(id, () => adiarSeteDias(id)),
    [executarAcao],
  );

  const aoSucessoModal = useCallback(
    (mensagem: string) => {
      setModal(null);
      setFeedback({ tipo: "sucesso", texto: mensagem });
      router.refresh();
    },
    [router],
  );

  const totalAtrasados = dados.secoes.atrasados.length;
  const totalPendentesHoje = dados.secoes.hoje.length;

  return (
    <div className="min-h-dvh bg-slate-50 pb-24">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                RB
              </span>
              <span className="text-base font-semibold text-slate-900">RetornoBox</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">{dados.lojaNome}</p>
          </div>
          <Link
            href="/novo"
            className="shrink-0 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Novo atendimento
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Painel de retornos</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Hoje: {formatarDataBR(dados.hoje)} · Mês: {formatarDataBR(dados.inicioMes)} a{" "}
            {formatarDataBR(dados.fimMes)}
          </p>
        </div>

        {feedback && (
          <div
            role={feedback.tipo === "erro" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              feedback.tipo === "erro"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <span>{feedback.texto}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Fechar mensagem"
              className="shrink-0 font-semibold opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {pendente && (
          <p role="status" className="text-center text-xs font-medium text-indigo-600">
            Atualizando dados...
          </p>
        )}

        <section aria-label="Indicadores" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <CartaoIndicador
            titulo="Clientes pendentes hoje"
            valor={String(dados.indicadores.pendentesHoje)}
            subtitulo={`Retornos: ${totalAtrasados} atrasados + ${totalPendentesHoje} para hoje`}
            destaque="atencao"
          />
          <CartaoIndicador
            titulo="Clientes recuperados no mês"
            valor={String(dados.indicadores.recuperadosMes)}
            subtitulo="Retornos convertidos no mês"
            destaque="positivo"
          />
          <CartaoIndicador
            titulo="Faturamento recuperado no mês (R$)"
            valor={formatarMoedaBR(dados.indicadores.faturamentoRecuperadoMes)}
            subtitulo="Valor dos novos serviços gerados"
            destaque="positivo"
          />
        </section>

        <div className="space-y-8">
          {SECOES.map((secao) => (
            <Secao
              key={secao.chave}
              titulo={secao.titulo}
              descricao={secao.descricao}
              vazia={secao.vazia}
              itens={dados.secoes[secao.chave]}
              processandoId={processandoId}
              aoConfirmarEnvio={aoConfirmarEnvio}
              aoAdiar={aoAdiar}
              aoAbrirConverter={(retorno) => setModal({ tipo: "converter", retorno })}
              aoAbrirIgnorar={(retorno) => setModal({ tipo: "ignorar", retorno })}
            />
          ))}
        </div>
      </main>

      {modal?.tipo === "converter" && (
        <ModalConverterRetorno
          retorno={modal.retorno}
          onFechar={() => setModal(null)}
          onSucesso={aoSucessoModal}
        />
      )}
      {modal?.tipo === "ignorar" && (
        <ModalConfirmarIgnorar
          retorno={modal.retorno}
          onFechar={() => setModal(null)}
          onSucesso={aoSucessoModal}
        />
      )}

      <BottomNav />
    </div>
  );
}
