// Placa antiga: ABC1234 | Mercosul: ABC1D23
export const PLACA_REGEX = /^(?:[A-Z]{3}\d{4}|[A-Z]{3}\d[A-Z]\d{2})$/;
export const TELEFONE_REGEX = /^55[1-9]\d{9,10}$/;

function limparPlaca(valor: string): string {
  return valor.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Verifica se a placa, após normalização, corresponde ao formato antigo ou Mercosul. */
export function placaEhValida(placa: string): boolean {
  return PLACA_REGEX.test(limparPlaca(placa));
}

/** Normaliza a placa (maiúsculas, sem hífen/espaço) e valida os formatos antigo e Mercosul. */
export function normalizarPlaca(placa: string): string {
  const normalizada = limparPlaca(placa);
  if (!PLACA_REGEX.test(normalizada)) {
    throw new Error(`Placa inválida: "${placa}". Use o formato ABC1234 ou ABC1D23.`);
  }
  return normalizada;
}

function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "").replace(/^00/, "");
}

/** Verifica se o telefone normalizado possui DDI 55, DDD e 8 ou 9 dígitos. */
export function telefoneEhValido(telefone: string): boolean {
  try {
    normalizarTelefone(telefone);
    return true;
  } catch {
    return false;
  }
}

/** Remove pontuação, garante o DDI 55 e valida o comprimento do telefone. */
export function normalizarTelefone(telefone: string): string {
  const digitos = somenteDigitos(telefone);
  const comDDI =
    digitos.length === 12 || digitos.length === 13
      ? digitos
      : digitos.length === 10 || digitos.length === 11
        ? `55${digitos}`
        : digitos;

  if (!TELEFONE_REGEX.test(comDDI)) {
    throw new Error(`Telefone inválido: "${telefone}". Informe DDD + número com DDI 55.`);
  }

  return comDDI;
}
