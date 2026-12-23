"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BottomNav } from "@/app/bottom-nav";
import { formatarDataBR, formatarDataHoraBR, formatarMoedaBR } from "@/lib/format";
import type { ClienteItem, RetornoItem, ServicoItem, VeiculoItem } from "./dados";

const STATUS_SERVICO: Record<string, string> = {
  em_andamento: "Em andamento",
  aguardando_retorno: "Aguardando retorno",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
};

const STATUS_RETORNO: Record<string, string> = {
  pendente: "Pendente",
  contatado: "Contatado",
  convertido: "Convertido",
  ignorado: "Ignorado",
};

function normalizarNome(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Mesma normalização da coluna gerada veiculos.placa_normalizada, sem exigir placa completa. */
function normalizarPlacaParcial(valor: string): string {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function BadgeStatus({ status, mapa }: { status: string; mapa: Record<string, string> }) {
  const texto = mapa[status] ?? status;
  const estilo =
    status === "pendente" || status === "aguardando_retorno"
      ? "bg-amber-50 text-amber-800"
      : status === "convertido" || status === "finalizado"
        ? "bg-emerald-50 text-emerald-800"
        : status === "ignorado" || status === "cancelado"
          ? "bg-slate-100 text-slate-600"
          : "bg-indigo-50 text-indigo-800";

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${estilo}`}>
      {texto}
    </span>
  );
}

function CartaoRetornoHistorico({ retorno }: { retorno: RetornoItem }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BadgeStatus status={retorno.status} mapa={STATUS_RETORNO} />
        <span className="text-slate-400">Registrado em {formatarDataHoraBR(retorno.criado_em)}</span>
      </div>

      <div className="mt-2 space-y-1">
        <p>
          <span className="text-slate-500">Previsto:</span>{" "}
          {formatarDataBR(retorno.data_prevista)}
          {retorno.adiado_ate ? (
            <>
              {" "}
              · <span className="text-slate-500">Adiado para:</span>{" "}
              <span className="font-semibold text-amber-800">
                {formatarDataBR(retorno.adiado_ate)}
              </span>
            </>
          ) : null}
        </p>
        {retorno.data_contato ? (
          <p>
            <span className="text-slate-500">Contatado em:</span>{" "}
            {formatarDataHoraBR(retorno.data_contato)}
          </p>
        ) : null}
        {retorno.servico_retorno_id ? (
          <p className="text-emerald-700">Gerou novo serviço e próximo retorno</p>
        ) : null}
      </div>

      {retorno.adiamentos.length > 0 && (
        <div className="mt-2.5 rounded-lg bg-amber-50/60 p-2.5">
          <p className="font-semibold text-amber-900">
            Adiamentos ({retorno.adiamentos.length})
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {retorno.adiamentos.map((adiamento) => (
              <li key={adiamento.id} className="text-amber-900">
                <span className="font-medium">
                  {formatarDataBR(adiamento.data_anterior)} →{" "}
                  {formatarDataBR(adiamento.data_nova)}
                </span>
                {adiamento.motivo ? ` · ${adiamento.motivo}` : ""}
                <span className="block text-[11px] text-amber-700">
                  {formatarDataHoraBR(adiamento.criado_em)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function CartaoServicoHistorico({ servico }: { servico: ServicoItem }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{servico.descricao}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatarDataBR(servico.data_servico)} · {formatarMoedaBR(servico.valor)}
          </p>
        </div>
        <BadgeStatus status={servico.status} mapa={STATUS_SERVICO} />
      </div>

      {servico.retornos.length > 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Retornos ({servico.retornos.length})
          </p>
          {servico.retornos.map((retorno) => (
            <CartaoRetornoHistorico key={retorno.id} retorno={retorno} />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-400">Nenhum retorno associado a este serviço.</p>
      )}
    </div>
  );
}

function CartaoVeiculo({ clienteId, veiculo }: { clienteId: string; veiculo: VeiculoItem }) {
  const resumo = [veiculo.marca, veiculo.modelo, veiculo.cor].filter(Boolean).join(" · ");
  const linkAtender = `/novo?cliente_id=${encodeURIComponent(clienteId)}&veiculo_id=${encodeURIComponent(veiculo.id)}`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{veiculo.placa}</p>
          {resumo ? <p className="mt-0.5 text-xs text-slate-500">{resumo}</p> : null}
        </div>
        <Link
          href={linkAtender}
          className="min-h-10 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100"
        >
          Atender este veículo
        </Link>
      </div>

      <div className="mt-3 border-t border-slate-100 pt-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Histórico de serviços e retornos ({veiculo.servicos.length})
        </p>
        {veiculo.servicos.length === 0 ? (
          <p className="text-xs text-slate-400">Nenhum serviço registrado para este veículo.</p>
        ) : (
          <div className="space-y-2.5">
            {veiculo.servicos.map((servico) => (
              <CartaoServicoHistorico key={servico.id} servico={servico} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ListaClientes({ clientes }: { clientes: ClienteItem[] }) {
  const [busca, setBusca] = useState("");

  const filtrados = useMemo(() => {
    const termo = busca.trim();
    if (!termo) return clientes;

    const nomeBusca = normalizarNome(termo);
    const placaBusca = normalizarPlacaParcial(termo);

    return clientes.filter(
      (cliente) =>
        normalizarNome(cliente.nome).includes(nomeBusca) ||
        cliente.veiculos.some((veiculo) => veiculo.placa_normalizada.includes(placaBusca)),
    );
  }, [clientes, busca]);

  return (
    <div className="min-h-dvh bg-slate-50 pb-24">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                RB
              </span>
              <span className="text-base font-semibold text-slate-900">RetornoBox</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">Clientes e histórico</p>
          </div>
          <Link
            href="/novo"
            className="shrink-0 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Novo atendimento
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Clientes</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {clientes.length} {clientes.length === 1 ? "cliente cadastrado" : "clientes cadastrados"}
          </p>
        </div>

        <div className="relative">
          <label htmlFor="busca-clientes" className="sr-only">
            Buscar por nome ou placa
          </label>
          <input
            id="busca-clientes"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou placa (ex.: ABC1234)"
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </div>

        {filtrados.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
            {busca.trim()
              ? "Nenhum cliente ou placa encontrado para essa busca."
              : "Nenhum cliente cadastrado ainda. Registre um novo atendimento para começar."}
          </div>
        ) : (
          <div className="space-y-4">
            {filtrados.map((cliente) => (
              <article
                key={cliente.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-slate-900">{cliente.nome}</h2>
                    <div className="mt-1 space-y-0.5 text-xs text-slate-500">
                      {cliente.telefone ? <p>{cliente.telefone}</p> : null}
                      {cliente.email ? <p>{cliente.email}</p> : null}
                    </div>
                  </div>
                  <Link
                    href={`/novo?cliente_id=${encodeURIComponent(cliente.id)}`}
                    className="min-h-10 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Novo atendimento
                  </Link>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                  {cliente.veiculos.length === 0 ? (
                    <p className="text-xs text-slate-400">Nenhum veículo cadastrado.</p>
                  ) : (
                    cliente.veiculos.map((veiculo) => (
                      <CartaoVeiculo key={veiculo.id} clienteId={cliente.id} veiculo={veiculo} />
                    ))
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
