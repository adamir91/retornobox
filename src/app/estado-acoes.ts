export type AcaoRetornoState = {
  ok: boolean;
  erro: string | null;
  mensagem?: string | null;
};

export const ESTADO_ACAO_INICIAL: AcaoRetornoState = { ok: false, erro: null };
