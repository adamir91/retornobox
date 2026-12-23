"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sair } from "@/app/login/actions";

function IconeHoje({ ativo }: { ativo: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={ativo ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M8 2v4M16 2v4M3 10h18" />
      <path d="m9 15 2 2 4-4" />
    </svg>
  );
}

function IconeNovo() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function IconeClientes({ ativo }: { ativo: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={ativo ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M16 5.5a3.5 3.5 0 0 1 0 6.5M17 20a5.5 5.5 0 0 0 4-5.3" />
    </svg>
  );
}

function IconeSair() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M14 16l4-4-4-4M18 12H9" />
    </svg>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const ativo = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[max(0.35rem,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(15,23,42,0.05)] backdrop-blur"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-4">
        <Link
          href="/"
          aria-current={ativo("/") ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition ${
            ativo("/") ? "text-indigo-700" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <IconeHoje ativo={ativo("/")} />
          <span>Hoje</span>
        </Link>

        <Link
          href="/novo"
          aria-current={ativo("/novo") ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition ${
            ativo("/novo") ? "text-indigo-700" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <IconeNovo />
          <span>Novo</span>
        </Link>

        <Link
          href="/clientes"
          aria-current={ativo("/clientes") ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition ${
            ativo("/clientes") ? "text-indigo-700" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <IconeClientes ativo={ativo("/clientes")} />
          <span>Clientes</span>
        </Link>

        <form action={sair} className="contents">
          <button
            type="submit"
            className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium text-slate-500 transition hover:text-red-700"
          >
            <IconeSair />
            <span>Sair</span>
          </button>
        </form>
      </div>
    </nav>
  );
}
