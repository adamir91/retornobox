export type AdiamentoItem = {
  id: string;
  data_anterior: string;
  data_nova: string;
  motivo: string | null;
  criado_em: string;
};

export type RetornoItem = {
  id: string;
  status: string;
  data_prevista: string;
  adiado_ate: string | null;
  data_contato: string | null;
  criado_em: string;
  servico_retorno_id: string | null;
  adiamentos: AdiamentoItem[];
};

export type ServicoItem = {
  id: string;
  descricao: string;
  valor: number;
  data_servico: string;
  status: string;
  retornos: RetornoItem[];
};

export type VeiculoItem = {
  id: string;
  placa: string;
  placa_normalizada: string;
  marca: string | null;
  modelo: string | null;
  cor: string | null;
  servicos: ServicoItem[];
};

export type ClienteItem = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  veiculos: VeiculoItem[];
};
