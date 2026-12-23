"use client";

import { useActionState } from "react";
import { criarLoja, sair } from "./actions";
import { ESTADO_INICIAL } from "./form-state";

export function EtapaLoja({ email }: { email: string }) {
  const [estado, acao, salvando] = useActionState(criarLoja, ESTADO_INICIAL);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md">
        <header className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-sm">
            RB
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Quase lá!
          </h1>
          <p className="mt-1 text-sm text-slate-500">Vamos configurar sua loja</p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-base font-semibold text-slate-900">Qual é o nome da sua loja?</h2>
          <p className="mt-1 text-sm text-slate-500">
            {email ? `Conta: ${email}. ` : ""}
            Esse nome identifica os registros da sua loja no RetornoBox.
          </p>

          {estado.erro && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
            >
              {estado.erro}
            </p>
          )}

          <form action={acao} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="nome-loja"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Nome da loja
              </label>
              <input
                id="nome-loja"
                name="nome"
                type="text"
                required
                minLength={2}
                maxLength={120}
                autoComplete="organization"
                autoFocus
                disabled={salvando}
                placeholder="Ex.: Auto Peças Centro"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {salvando ? "Criando loja..." : "Criar loja e continuar"}
            </button>
          </form>

          <form action={sair} className="mt-4 text-center">
            <button
              type="submit"
              disabled={salvando}
              className="text-sm font-medium text-slate-500 underline underline-offset-2 hover:text-slate-800 disabled:opacity-60"
            >
              Sair da conta
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
