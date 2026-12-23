import { TIME_ZONE } from "@/lib/dates";

/** Formata uma DATE (YYYY-MM-DD) para dd/mm/aaaa sem deslocamento de fuso. */
export function formatarDataBR(data: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!partes) return data;
  return `${partes[3]}/${partes[2]}/${partes[1]}`;
}

/** Formata um valor monetário em reais (pt-BR). */
export function formatarMoedaBR(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);
}

/** Formata um timestamptz para data e hora de São Paulo. */
export function formatarDataHoraBR(valor: string): string {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

/** Converte texto de valor monetário (ex.: "1.250,00" ou "1250.50") em número. */
export function interpretarValorMonetario(texto: string): number {
  const limpo = texto.trim();
  if (!limpo) return 0;

  const comPontoDecimal =
    limpo.includes(",") && limpo.includes(".")
      ? limpo.replace(/\./g, "").replace(",", ".")
      : limpo.replace(",", ".");

  return Number(comPontoDecimal);
}
