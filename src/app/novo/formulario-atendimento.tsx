"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { BottomNav } from "@/app/bottom-nav";
import { calcularDataVencimento } from "@/lib/dates";
import { formatarDataBR } from "@/lib/format";
import { normalizarPlaca, placaEhValida } from "@/lib/normalize";
import { registrarAtendimento } from "./actions";
import type { OpcoesNovoAtendimento, VeiculoExistente } from "./dados";
import {
  ESTADO_INICIAL_ATENDIMENTO,
  type EstadoAtendimento,
  type ModoCliente,
} from "./estado";

const PRAZOS = [30, 60, 90, 180, 365] as const;

const CAMPO =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50";

const ROTULO = "mb-1.5 block text-sm font-medium text-slate-700";

function gerarUuid(): string {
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

function limparPlacaDigita(valor: string): string {
  const limpo = valor.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (!placaEhValida(limpo)) return limpo;
  try {
    return normalizarPlaca(limpo);
  } catch {
    return limpo;
  }
}

export function FormularioAtendimento({
  opcoes,
  preselecao = null,
}: {
  opcoes: OpcoesNovoAtendimento;
  preselecao?: { clienteId: string; veiculoId: string | null } | null;
}) {
  const estadoInicial: EstadoAtendimento = useMemo(
    () => ({
      ...ESTADO_INICIAL_ATENDIMENTO,
      data_servico: opcoes.hoje,
      data_prevista: calcularDataVencimento(opcoes.hoje, 30),
    }),
    [opcoes.hoje],
  );

  const [estado, acao, salvando] = useActionState(registrarAtendimento, estadoInicial);
  const [idempotencyKey] = useState(gerarUuid);
  const veiculoPreselecionado = useMemo(
    () =>
      preselecao?.veiculoId
        ? opcoes.veiculos.find(
            (v) => v.id === preselecao.veiculoId && v.cliente_id === preselecao.clienteId,
          )
        : undefined,
    [opcoes.veiculos, preselecao],
  );
  const [modo, setModo] = useState<ModoCliente>(
    preselecao
      ? "existente"
      : (estado.modo ?? (opcoes.clientes.length > 0 ? "existente" : "novo")),
  );
  const [clienteId, setClienteId] = useState(
    preselecao?.clienteId ?? estado.cliente_id ?? "",
  );
  const [nomeCliente, setNomeCliente] = useState(estado.cliente_nome ?? "");
  const [telefoneCliente, setTelefoneCliente] = useState(estado.cliente_telefone ?? "");
  const [veiculoId, setVeiculoId] = useState(veiculoPreselecionado?.id ?? "");
  const [placa, setPlaca] = useState(estado.placa ?? veiculoPreselecionado?.placa ?? "");
  const [marca, setMarca] = useState(
    estado.veiculo_marca ?? veiculoPreselecionado?.marca ?? "",
  );
  const [modelo, setModelo] = useState(
    estado.veiculo_modelo ?? veiculoPreselecionado?.modelo ?? "",
  );
  const [cor, setCor] = useState(estado.veiculo_cor ?? veiculoPreselecionado?.cor ?? "");
  const [descricao, setDescricao] = useState(estado.servico_descricao ?? "");
  const [valor, setValor] = useState(estado.valor ?? "");
  const [dataServico, setDataServico] = useState(estado.data_servico ?? opcoes.hoje);
  const [dataPrevista, setDataPrevista] = useState(
    estado.data_prevista ?? calcularDataVencimento(opcoes.hoje, 30),
  );
  const [prazoSelecionado, setPrazoSelecionado] = useState<number | "personalizada">(30);

  const veiculosDoCliente = useMemo(
    () => opcoes.veiculos.filter((v) => v.cliente_id === clienteId),
    [opcoes.veiculos, clienteId],
  );

  function aoTrocarCliente(id: string) {
    setClienteId(id);
    setVeiculoId("");
    setPlaca("");
    setMarca("");
    setModelo("");
    setCor("");
  }

  function aoSelecionarVeiculo(id: string) {
    setVeiculoId(id);
    const veiculo: VeiculoExistente | undefined = veiculosDoCliente.find((v) => v.id === id);
    if (veiculo) {
      setPlaca(veiculo.placa);
      setMarca(veiculo.marca ?? "");
      setModelo(veiculo.modelo ?? "");
      setCor(veiculo.cor ?? "");
    } else {
      setPlaca("");
      setMarca("");
      setModelo("");
      setCor("");
    }
  }

  function aplicarPrazo(dias: number) {
    setPrazoSelecionado(dias);
    setDataPrevista(calcularDataVencimento(opcoes.hoje, dias));
  }

  const placaValida = placaEhValida(placa);

  return (
    <div className="min-h-dvh bg-slate-50 pb-24">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                RB
              </span>
              <span className="text-base font-semibold text-slate-900">RetornoBox</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">{opcoes.lojaNome}</p>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Voltar ao painel
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Novo atendimento</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Registra o serviço e agenda o retorno automaticamente
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {estado.erro && (
            <p
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              {estado.erro}
            </p>
          )}

          <form action={acao} className="space-y-5">
            <input type="hidden" name="modo" value={modo} />
            <input type="hidden" name="idempotency_key" value={idempotencyKey} />

            <div>
              <p className={`${ROTULO} mb-2`}>Cliente</p>
              <div
                role="tablist"
                aria-label="Tipo de cliente"
                className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === "existente"}
                  disabled={salvando || opcoes.clientes.length === 0}
                  onClick={() => setModo("existente")}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    modo === "existente"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Cliente existente
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === "novo"}
                  disabled={salvando}
                  onClick={() => setModo("novo")}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    modo === "novo"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Novo cliente
                </button>
              </div>
              {opcoes.clientes.length === 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  Ainda não há clientes cadastrados. Use &ldquo;Novo cliente&rdquo;.
                </p>
              )}
            </div>

            {modo === "existente" ? (
              <div className="space-y-4 rounded-xl bg-slate-50 p-4">
                <div>
                  <label htmlFor="cliente-id" className={ROTULO}>
                    Selecionar cliente
                  </label>
                  <select
                    id="cliente-id"
                    name="cliente_id"
                    required
                    value={clienteId}
                    disabled={salvando}
                    onChange={(e) => aoTrocarCliente(e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">Escolha um cliente...</option>
                    {opcoes.clientes.map((cliente) => (
                      <option key={cliente.id} value={cliente.id}>
                        {cliente.nome}
                        {cliente.telefone ? ` · ${cliente.telefone}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="veiculo-id" className={ROTULO}>
                    Veículo cadastrado <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <select
                    id="veiculo-id"
                    value={veiculoId}
                    disabled={salvando || !clienteId}
                    onChange={(e) => aoSelecionarVeiculo(e.target.value)}
                    className={CAMPO}
                  >
                    <option value="">
                      {clienteId ? "Novo veículo / informar placa abaixo" : "Selecione um cliente primeiro"}
                    </option>
                    {veiculosDoCliente.map((veiculo) => (
                      <option key={veiculo.id} value={veiculo.id}>
                        {veiculo.placa}
                        {[veiculo.marca, veiculo.modelo].filter(Boolean).join(" ")
                          ? ` · ${[veiculo.marca, veiculo.modelo].filter(Boolean).join(" ")}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="space-y-4 rounded-xl bg-slate-50 p-4">
                <div>
                  <label htmlFor="cliente-nome" className={ROTULO}>
                    Nome do cliente
                  </label>
                  <input
                    id="cliente-nome"
                    name="cliente_nome"
                    type="text"
                    required
                    maxLength={200}
                    autoComplete="name"
                    value={nomeCliente}
                    onChange={(e) => setNomeCliente(e.target.value)}
                    disabled={salvando}
                    placeholder="Ex.: Maria Oliveira"
                    className={CAMPO}
                  />
                </div>
                <div>
                  <label htmlFor="cliente-telefone" className={ROTULO}>
                    Telefone / WhatsApp <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="cliente-telefone"
                    name="cliente_telefone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={telefoneCliente}
                    onChange={(e) => setTelefoneCliente(e.target.value)}
                    disabled={salvando}
                    placeholder="Ex.: 11999999999 (DDD + número)"
                    className={CAMPO}
                  />
                  <p className="mt-1.5 text-xs text-slate-500">Informe DDD + número com DDI 55.</p>
                </div>
              </div>
            )}

            <div className="space-y-4 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">Veículo</h2>

              <div>
                <label htmlFor="placa" className={ROTULO}>
                  Placa
                </label>
                <input
                  id="placa"
                  name="placa"
                  type="text"
                  required
                  maxLength={8}
                  value={placa}
                  disabled={salvando}
                  onChange={(e) => setPlaca(limparPlacaDigita(e.target.value))}
                  aria-invalid={placa.length > 0 && !placaValida}
                  placeholder="ABC1234 ou ABC1D23"
                  className={CAMPO}
                />
                {placa.length > 0 && !placaValida ? (
                  <p className="mt-1.5 text-xs text-red-600">
                    Placa inválida. Use o formato ABC1234 ou ABC1D23.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500">Formato antigo ou Mercosul.</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="veiculo-marca" className={ROTULO}>
                    Marca <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="veiculo-marca"
                    name="veiculo_marca"
                    type="text"
                    maxLength={200}
                    value={marca}
                    disabled={salvando}
                    onChange={(e) => setMarca(e.target.value)}
                    placeholder="Ex.: Fiat"
                    className={CAMPO}
                  />
                </div>
                <div>
                  <label htmlFor="veiculo-modelo" className={ROTULO}>
                    Modelo <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="veiculo-modelo"
                    name="veiculo_modelo"
                    type="text"
                    maxLength={200}
                    value={modelo}
                    disabled={salvando}
                    onChange={(e) => setModelo(e.target.value)}
                    placeholder="Ex.: Uno"
                    className={CAMPO}
                  />
                </div>
                <div>
                  <label htmlFor="veiculo-cor" className={ROTULO}>
                    Cor <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="veiculo-cor"
                    name="veiculo_cor"
                    type="text"
                    maxLength={200}
                    value={cor}
                    disabled={salvando}
                    onChange={(e) => setCor(e.target.value)}
                    placeholder="Ex.: Branco"
                    className={CAMPO}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">Serviço</h2>

              <div>
                <label htmlFor="servico-descricao" className={ROTULO}>
                  Descrição do serviço
                </label>
                <textarea
                  id="servico-descricao"
                  name="servico_descricao"
                  required
                  rows={2}
                  maxLength={200}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  disabled={salvando}
                  placeholder="Ex.: Troca de óleo e filtro"
                  className={CAMPO}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="valor" className={ROTULO}>
                    Valor (R$) <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="valor"
                    name="valor"
                    type="text"
                    inputMode="decimal"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    disabled={salvando}
                    placeholder="0,00"
                    className={CAMPO}
                  />
                </div>
                <div>
                  <label htmlFor="data-servico" className={ROTULO}>
                    Data do serviço <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="data-servico"
                    name="data_servico"
                    type="date"
                    value={dataServico}
                    disabled={salvando}
                    onChange={(e) => setDataServico(e.target.value)}
                    className={CAMPO}
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Padrão: hoje ({formatarDataBR(opcoes.hoje)}, São Paulo)
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">Prazo de retorno</h2>
              <p className="text-xs text-slate-500">Escolha um atalho ou informe uma data personalizada</p>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {PRAZOS.map((dias) => {
                  const ativo = prazoSelecionado === dias;
                  return (
                    <button
                      key={dias}
                      type="button"
                      disabled={salvando}
                      onClick={() => aplicarPrazo(dias)}
                      aria-pressed={ativo}
                      className={`min-h-14 rounded-xl border px-2 py-2 text-center transition disabled:opacity-50 ${
                        ativo
                          ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="block text-sm font-semibold">{dias} dias</span>
                      <span className="mt-0.5 block text-[11px] opacity-80">
                        {formatarDataBR(calcularDataVencimento(opcoes.hoje, dias))}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => setPrazoSelecionado("personalizada")}
                  aria-pressed={prazoSelecionado === "personalizada"}
                  className={`min-h-14 rounded-xl border px-2 py-2 text-center text-sm font-semibold transition disabled:opacity-50 ${
                    prazoSelecionado === "personalizada"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Personalizada
                </button>
              </div>

              <div>
                <label htmlFor="data-prevista" className={ROTULO}>
                  Data prevista de retorno
                </label>
                <input
                  id="data-prevista"
                  name="data_prevista"
                  type="date"
                  required
                  min={opcoes.hoje}
                  value={dataPrevista}
                  disabled={salvando}
                  onChange={(e) => {
                    setPrazoSelecionado("personalizada");
                    setDataPrevista(e.target.value);
                  }}
                  className={CAMPO}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {salvando ? "Registrando atendimento..." : "Registrar atendimento"}
            </button>
          </form>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
