export type ModoCliente = "existente" | "novo";

export type EstadoAtendimento = {
  erro: string | null;
  modo?: ModoCliente;
  cliente_id?: string;
  cliente_nome?: string;
  cliente_telefone?: string;
  placa?: string;
  veiculo_marca?: string;
  veiculo_modelo?: string;
  veiculo_cor?: string;
  servico_descricao?: string;
  valor?: string;
  data_servico?: string;
  data_prevista?: string;
};

export const ESTADO_INICIAL_ATENDIMENTO: EstadoAtendimento = { erro: null };

export function valorTexto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
}
