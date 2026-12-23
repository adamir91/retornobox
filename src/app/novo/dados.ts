export type ClienteExistente = {
  id: string;
  nome: string;
  telefone: string | null;
};

export type VeiculoExistente = {
  id: string;
  cliente_id: string;
  placa: string;
  marca: string | null;
  modelo: string | null;
  cor: string | null;
};

export type OpcoesNovoAtendimento = {
  lojaNome: string;
  hoje: string;
  clientes: ClienteExistente[];
  veiculos: VeiculoExistente[];
};
