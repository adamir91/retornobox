export const TIME_ZONE = "America/Sao_Paulo";

const DATA_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const formatadorSP = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

type PartesData = { ano: number; mes: number; dia: number };

function partesDataSP(data: Date): PartesData {
  const partes = formatadorSP.formatToParts(data);
  const ano = Number(partes.find((p) => p.type === "year")?.value);
  const mes = Number(partes.find((p) => p.type === "month")?.value);
  const dia = Number(partes.find((p) => p.type === "day")?.value);
  return { ano, mes, dia };
}

function partesDataISO(data: string): PartesData {
  const match = DATA_REGEX.exec(data);
  if (!match) {
    throw new Error(`Data inválida: "${data}". Use o formato YYYY-MM-DD.`);
  }

  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const utc = new Date(Date.UTC(ano, mes - 1, dia));

  if (
    utc.getUTCFullYear() !== ano ||
    utc.getUTCMonth() + 1 !== mes ||
    utc.getUTCDate() !== dia
  ) {
    throw new Error(`Data inválida: "${data}".`);
  }

  return { ano, mes, dia };
}

function resolverPartes(referencia: Date | string): PartesData {
  return typeof referencia === "string"
    ? partesDataISO(referencia)
    : partesDataSP(referencia);
}

/** Retorna a data de hoje em America/Sao_Paulo, no formato YYYY-MM-DD. */
export function hojeSP(agora: Date = new Date()): string {
  const { ano, mes, dia } = partesDataSP(agora);
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Retorna o primeiro dia do mês da referência em America/Sao_Paulo (YYYY-MM-DD). */
export function inicioMesSP(referencia: Date | string = new Date()): string {
  const { ano, mes } = resolverPartes(referencia);
  return `${ano}-${String(mes).padStart(2, "0")}-01`;
}

/** Retorna o último dia do mês da referência em America/Sao_Paulo (YYYY-MM-DD). */
export function fimMesSP(referencia: Date | string = new Date()): string {
  const { ano, mes } = resolverPartes(referencia);
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(ultimoDia).padStart(2, "0")}`;
}

/** Soma N dias corridos a uma data base (DATE, YYYY-MM-DD), sem fuso horário. */
export function calcularDataVencimento(dataBase: string, dias: number): string {
  partesDataISO(dataBase);

  if (!Number.isInteger(dias) || dias < 0) {
    throw new Error("A quantidade de dias deve ser um inteiro não negativo.");
  }

  const data = new Date(`${dataBase}T00:00:00.000Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}
