export type RetornoCardData = {
  id: string;
  status: "pendente" | "contatado";
  clienteNome: string;
  telefone: string | null;
  placa: string;
  veiculoResumo: string;
  servicoDescricao: string;
  servicoValor: number;
  dataPrevista: string;
  adiadoAte: string | null;
  /** Data efetiva do retorno: adiado_ate ?? data_prevista. */
  dataAlvo: string;
  dataContato: string | null;
  whatsappUrl: string | null;
};

export type SecoesRetornos = {
  atrasados: RetornoCardData[];
  hoje: RetornoCardData[];
  contatados: RetornoCardData[];
};

export type Indicadores = {
  pendentesHoje: number;
  recuperadosMes: number;
  faturamentoRecuperadoMes: number;
};

export type DadosTelaInicial = {
  lojaNome: string;
  hoje: string;
  inicioMes: string;
  fimMes: string;
  indicadores: Indicadores;
  secoes: SecoesRetornos;
};
