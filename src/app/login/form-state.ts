export type FormState = {
  erro: string | null;
  sucesso?: string | null;
  email?: string;
};

export const ESTADO_INICIAL: FormState = { erro: null };
