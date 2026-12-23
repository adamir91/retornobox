"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { calcularDataVencimento, hojeSP } from "@/lib/dates";
import { formatarDataBR } from "@/lib/format";
import { converterRetorno, ignorarRetorno } from "./actions";
import type { RetornoCardData } from "./dados";
import { ESTADO_ACAO_INICIAL } from "./estado-acoes";

type ModalProps = {
  retorno: RetornoCardData;
  onFechar: () => void;
  onSucesso: (mensagem: string) => void;
};

function criarIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function useTeclaEscape(ativa: boolean, onFechar: () => void) {
  useEffect(() => {
    if (!ativa) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onFechar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [ativa, onFechar]);
}

function MolduraModal({
  titulo,
  children,
  onFechar,
  bloqueado,
}: {
  titulo: string;
  children: React.ReactNode;
  onFechar: () => void;
  bloqueado: boolean;
}) {
  useTeclaEscape(!bloqueado, onFechar);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(evento) => {
        if (!bloqueado && evento.target === evento.currentTarget) onFechar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal"
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="titulo-modal" className="text-lg font-semibold text-slate-900">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            disabled={bloqueado}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ModalConverterRetorno({ retorno, onFechar, onSucesso }: ModalProps) {
  const [idempotencyKey] = useState(criarIdempotencyKey);
  const [estado, acao, salvando] = useActionState(converterRetorno, ESTADO_ACAO_INICIAL);
  const notificado = useRef(false);

  useEffect(() => {
    if (estado.ok && !notificado.current) {
      notificado.current = true;
      onSucesso(estado.mensagem ?? "Retorno convertido com sucesso.");
    }
  }, [estado, onSucesso]);

  const prazoPadrao = calcularDataVencimento(hojeSP(), 30);

  return (
    <MolduraModal
      titulo="Registrar retorno convertido"
      onFechar={onFechar}
      bloqueado={salvando}
    >
      <div className="mb-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
        <p className="font-medium text-slate-900">{retorno.clienteNome}</p>
        <p className="mt-0.5 text-slate-600">
          {retorno.placa} · Retorno de {formatarDataBR(retorno.dataAlvo)}
        </p>
        <p className="mt-0.5 text-slate-500">{retorno.servicoDescricao}</p>
      </div>

      {estado.erro && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
        >
          {estado.erro}
        </p>
      )}

      <form action={acao} className="space-y-4">
        <input type="hidden" name="retorno_id" value={retorno.id} />
        <input type="hidden" name="idempotency_key" value={idempotencyKey} />

        <div>
          <label
            htmlFor="servico-descricao"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Novo serviço
          </label>
          <textarea
            id="servico-descricao"
            name="servico_descricao"
            required
            rows={2}
            maxLength={200}
            disabled={salvando}
            placeholder="Ex.: Troca de óleo e revisão"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="valor-servico" className="mb-1.5 block text-sm font-medium text-slate-700">
              Valor (R$)
            </label>
            <input
              id="valor-servico"
              name="valor"
              type="text"
              inputMode="decimal"
              disabled={salvando}
              placeholder="0,00"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label
              htmlFor="data-servico"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Data do serviço <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <input
              id="data-servico"
              name="data_servico"
              type="date"
              disabled={salvando}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="data-prevista"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Próxima data prevista de retorno
          </label>
          <input
            id="data-prevista"
            name="data_prevista"
            type="date"
            required
            defaultValue={prazoPadrao}
            disabled={salvando}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onFechar}
            disabled={salvando}
            className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando}
            className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {salvando ? "Registrando..." : "Confirmar conversão"}
          </button>
        </div>
      </form>
    </MolduraModal>
  );
}

export function ModalConfirmarIgnorar({ retorno, onFechar, onSucesso }: ModalProps) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const confirmar = () => {
    setErro(null);
    iniciar(async () => {
      const resultado = await ignorarRetorno(retorno.id);
      if (!resultado.ok) {
        setErro(resultado.erro ?? "Não foi possível ignorar este retorno.");
        return;
      }
      onSucesso(resultado.mensagem ?? "Retorno ignorado.");
    });
  };

  return (
    <MolduraModal titulo="Ignorar retorno?" onFechar={onFechar} bloqueado={pendente}>
      <p className="text-sm text-slate-600">
        Tem certeza que deseja ignorar o retorno de{" "}
        <span className="font-semibold text-slate-900">{retorno.clienteNome}</span> (
        {retorno.placa})? Essa ação não poderá ser desfeita.
      </p>

      {erro && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
        >
          {erro}
        </p>
      )}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onFechar}
          disabled={pendente}
          className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={pendente}
          className="rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pendente ? "Ignorando..." : "Sim, ignorar"}
        </button>
      </div>
    </MolduraModal>
  );
}
