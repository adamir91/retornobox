import { normalizarTelefone } from "@/lib/normalize";

/** Gera um link wa.me seguro com telefone normalizado e mensagem codificada. */
export function gerarLinkWhatsApp(telefone: string, mensagem?: string): string {
  const numero = normalizarTelefone(telefone);
  const texto = mensagem?.trim();

  if (!texto) {
    return `https://wa.me/${numero}`;
  }

  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
