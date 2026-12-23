type ErroAuth = { code?: string; message?: string } | null | undefined;

const MENSAGENS_POR_CODIGO: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos. Confira seus dados e tente novamente.",
  email_not_confirmed:
    "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada e a pasta de spam.",
  user_already_exists: "Já existe uma conta com este e-mail. Vá para a aba Entrar.",
  weak_password: "A senha é muito fraca. Use pelo menos 6 caracteres.",
  invalid_email: "Informe um e-mail válido.",
  over_email_send_rate_limit:
    "Muitas tentativas de envio de e-mail. Aguarde alguns instantes e tente novamente.",
  over_request_rate_limit:
    "Muitas tentativas. Aguarde alguns instantes e tente novamente.",
  email_address_not_authorized: "Este e-mail não está autorizado para criar uma conta.",
  signup_disabled: "O cadastro está temporariamente indisponível.",
  session_not_found: "Sua sessão expirou. Faça login novamente.",
  otp_expired: "O link de confirmação expirou. Solicite um novo e-mail de confirmação.",
};

const FALLBACK = "Não foi possível concluir a operação. Tente novamente em alguns instantes.";

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Traduz erros do Supabase Auth para mensagens amigáveis em português. */
export function mensagemAmigavelAuth(erro: ErroAuth): string {
  if (!erro) return FALLBACK;
  if (erro.code && MENSAGENS_POR_CODIGO[erro.code]) {
    return MENSAGENS_POR_CODIGO[erro.code];
  }

  const mensagem = normalizar(erro.message ?? "");

  if (mensagem.includes("invalid login credentials")) {
    return MENSAGENS_POR_CODIGO.invalid_credentials;
  }
  if (mensagem.includes("email not confirmed")) {
    return MENSAGENS_POR_CODIGO.email_not_confirmed;
  }
  if (mensagem.includes("user already registered") || mensagem.includes("already exists")) {
    return MENSAGENS_POR_CODIGO.user_already_exists;
  }
  if (mensagem.includes("password should be at least") || mensagem.includes("weak password")) {
    return MENSAGENS_POR_CODIGO.weak_password;
  }
  if (mensagem.includes("unable to validate email")) {
    return MENSAGENS_POR_CODIGO.invalid_email;
  }
  if (mensagem.includes("rate limit")) {
    return MENSAGENS_POR_CODIGO.over_request_rate_limit;
  }

  return FALLBACK;
}
