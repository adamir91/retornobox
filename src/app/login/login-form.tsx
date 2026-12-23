"use client";

import { useActionState, useState } from "react";
import { cadastrar, entrar } from "./actions";
import { ESTADO_INICIAL } from "./form-state";

type Aba = "login" | "cadastro";

export function LoginForm() {
  const [aba, setAba] = useState<Aba>("login");
  const [estadoEntrar, acaoEntrar, entrando] = useActionState(entrar, ESTADO_INICIAL);
  const [estadoCadastrar, acaoCadastrar, cadastrando] = useActionState(
    cadastrar,
    ESTADO_INICIAL,
  );

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md">
        <header className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-sm">
            RB
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">RetornoBox</h1>
          <p className="mt-1 text-sm text-slate-500">
            Gestão de devoluções e retornos da sua loja
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div
            role="tablist"
            aria-label="Acesso à conta"
            className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              id="aba-login"
              aria-selected={aba === "login"}
              aria-controls="painel-login"
              onClick={() => setAba("login")}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                aba === "login"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              id="aba-cadastro"
              aria-selected={aba === "cadastro"}
              aria-controls="painel-cadastro"
              onClick={() => setAba("cadastro")}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                aba === "cadastro"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Criar conta
            </button>
          </div>

          {aba === "login" ? (
            <div role="tabpanel" id="painel-login" aria-labelledby="aba-login">
              <h2 className="mb-4 text-base font-semibold text-slate-900">Acesse sua conta</h2>

              {estadoEntrar.erro && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  {estadoEntrar.erro}
                </p>
              )}

              <form action={acaoEntrar} className="space-y-4">
                <div>
                  <label
                    htmlFor="email-login"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    E-mail
                  </label>
                  <input
                    id="email-login"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    defaultValue={estadoEntrar.email ?? ""}
                    disabled={entrando}
                    placeholder="voce@email.com"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="senha-login"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Senha
                  </label>
                  <input
                    id="senha-login"
                    name="senha"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="current-password"
                    disabled={entrando}
                    placeholder="Sua senha"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={entrando}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {entrando ? "Entrando..." : "Entrar"}
                </button>
              </form>
            </div>
          ) : (
            <div role="tabpanel" id="painel-cadastro" aria-labelledby="aba-cadastro">
              <h2 className="mb-4 text-base font-semibold text-slate-900">Crie sua conta</h2>

              {estadoCadastrar.erro && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  {estadoCadastrar.erro}
                </p>
              )}

              {estadoCadastrar.sucesso && (
                <div
                  role="status"
                  className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
                >
                  <p>{estadoCadastrar.sucesso}</p>
                  <button
                    type="button"
                    onClick={() => setAba("login")}
                    className="mt-2 font-semibold underline underline-offset-2"
                  >
                    Ir para Entrar
                  </button>
                </div>
              )}

              <form action={acaoCadastrar} className="space-y-4">
                <div>
                  <label
                    htmlFor="email-cadastro"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    E-mail
                  </label>
                  <input
                    id="email-cadastro"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    defaultValue={estadoCadastrar.email ?? ""}
                    disabled={cadastrando}
                    placeholder="voce@email.com"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="senha-cadastro"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Senha
                  </label>
                  <input
                    id="senha-cadastro"
                    name="senha"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    disabled={cadastrando}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">Use pelo menos 6 caracteres.</p>
                </div>

                <button
                  type="submit"
                  disabled={cadastrando}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {cadastrando ? "Criando conta..." : "Criar conta"}
                </button>
              </form>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
