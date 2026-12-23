import { describe, expect, it } from "vitest";
import {
  adiamentoSchema,
  atendimentoSchema,
  clienteSchema,
  conversaoSchema,
  veiculoSchema,
} from "@/lib/schemas";

const UUID = "11111111-1111-4111-8111-111111111111";
const OUTRO_UUID = "22222222-2222-4222-8222-222222222222";

describe("clienteSchema", () => {
  it("aceita nome obrigatório e normaliza campos opcionais", () => {
    expect(clienteSchema.parse({ nome: "  João Silva  " })).toEqual({
      nome: "João Silva",
      telefone: undefined,
      email: undefined,
    });
    expect(clienteSchema.parse({
      nome: "Maria",
      telefone: "(11) 98765-4321",
      email: " maria@exemplo.com ",
    })).toEqual({
      nome: "Maria",
      telefone: "5511987654321",
      email: "maria@exemplo.com",
    });
    expect(clienteSchema.parse({ nome: "Maria", telefone: "", email: "" })).toEqual({
      nome: "Maria",
      telefone: undefined,
      email: undefined,
    });
  });

  it("rejeita nome vazio, e-mail e telefone inválidos", () => {
    expect(clienteSchema.safeParse({ nome: "   " }).success).toBe(false);
    expect(clienteSchema.safeParse({ nome: "Maria", email: "invalido" }).success).toBe(false);
    expect(clienteSchema.safeParse({ nome: "Maria", telefone: "12345" }).success).toBe(false);
  });
});

describe("veiculoSchema", () => {
  it("aceita placas antiga e Mercosul com opcionais vazios", () => {
    expect(veiculoSchema.parse({ placa: "abc-1234", marca: "", modelo: "", cor: "" })).toEqual({
      placa: "ABC1234",
      marca: undefined,
      modelo: undefined,
      cor: undefined,
    });
    expect(veiculoSchema.parse({ placa: "abc 1d23", marca: "Ford", modelo: "Ka", cor: "Prata" }))
      .toEqual({
        placa: "ABC1D23",
        marca: "Ford",
        modelo: "Ka",
        cor: "Prata",
      });
  });

  it("rejeita placa inválida", () => {
    expect(veiculoSchema.safeParse({ placa: "ABC12" }).success).toBe(false);
    expect(veiculoSchema.safeParse({}).success).toBe(false);
  });
});

describe("atendimentoSchema", () => {
  const base = {
    placa: "abc-1d23",
    servico_descricao: "Troca de óleo",
    data_prevista: "2027-01-22",
    idempotency_key: UUID,
  };

  it("aceita cliente novo com dados completos", () => {
    const parsed = atendimentoSchema.parse({
      ...base,
      cliente_nome: "João Silva",
      cliente_telefone: "(11) 98765-4321",
      cliente_email: "joao@exemplo.com",
      veiculo_marca: "Honda",
      veiculo_modelo: "Civic",
      veiculo_cor: "Preto",
      valor: 150.5,
      data_servico: "2026-12-23",
    });
    expect(parsed.placa).toBe("ABC1D23");
    expect(parsed.cliente_telefone).toBe("5511987654321");
    expect(parsed.valor).toBe(150.5);
  });

  it("aceita cliente existente via cliente_id", () => {
    expect(atendimentoSchema.parse({ ...base, cliente_id: OUTRO_UUID }).cliente_id).toBe(OUTRO_UUID);
  });

  it("exige cliente_id ou cliente_nome, mas não ambos", () => {
    expect(atendimentoSchema.safeParse(base).success).toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_id: UUID, cliente_nome: "João" }).success)
      .toBe(false);
  });

  it("valida valor, datas, placa, descrição e chave de idempotência", () => {
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", valor: 0 }).success).toBe(true);
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", valor: -0.01 }).success)
      .toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", servico_descricao: "" }).success)
      .toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", placa: "ABC12" }).success)
      .toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", data_prevista: "2027-02-30" }).success)
      .toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", data_servico: "23/12/2026" }).success)
      .toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_nome: "João", idempotency_key: "abc" }).success)
      .toBe(false);
    expect(atendimentoSchema.safeParse({ ...base, cliente_id: "abc" }).success).toBe(false);
  });
});

describe("adiamentoSchema", () => {
  it("valida adiamento com e sem motivo", () => {
    expect(adiamentoSchema.parse({ retorno_id: UUID, adiar_ate: "2027-02-28" })).toEqual({
      retorno_id: UUID,
      adiar_ate: "2027-02-28",
      motivo: undefined,
    });
    expect(adiamentoSchema.parse({ retorno_id: UUID, adiar_ate: "2027-02-28", motivo: "Cliente viajou" }))
      .toEqual({ retorno_id: UUID, adiar_ate: "2027-02-28", motivo: "Cliente viajou" });
  });

  it("rejeita retorno_id, data e motivo inválidos", () => {
    expect(adiamentoSchema.safeParse({ retorno_id: "abc", adiar_ate: "2027-02-28" }).success)
      .toBe(false);
    expect(adiamentoSchema.safeParse({ retorno_id: UUID, adiar_ate: "2027-02-29" }).success)
      .toBe(false);
    expect(adiamentoSchema.safeParse({ retorno_id: UUID, adiar_ate: "28/02/2027" }).success)
      .toBe(false);
    expect(adiamentoSchema.safeParse({ retorno_id: UUID, adiar_ate: "2027-02-28", motivo: "x".repeat(201) }).success)
      .toBe(false);
  });
});

describe("conversaoSchema", () => {
  const base = {
    retorno_id: UUID,
    servico_descricao: "Revisão completa",
    data_prevista: "2027-03-22",
    idempotency_key: OUTRO_UUID,
  };

  it("valida conversão com e sem campos opcionais", () => {
    expect(conversaoSchema.parse(base)).toEqual({
      ...base,
      valor: undefined,
      data_servico: undefined,
    });
    expect(conversaoSchema.parse({ ...base, valor: 320, data_servico: "2026-12-22" }))
      .toEqual({ ...base, valor: 320, data_servico: "2026-12-22" });
  });

  it("rejeita campos obrigatórios ausentes ou inválidos", () => {
    expect(conversaoSchema.safeParse({ ...base, valor: -1 }).success).toBe(false);
    expect(conversaoSchema.safeParse({ ...base, servico_descricao: "  " }).success).toBe(false);
    expect(conversaoSchema.safeParse({ ...base, idempotency_key: "abc" }).success).toBe(false);
    expect(conversaoSchema.safeParse({ ...base, data_prevista: undefined }).success).toBe(false);
    expect(conversaoSchema.safeParse({ ...base, data_servico: "2027-02-30" }).success).toBe(false);
    expect(conversaoSchema.safeParse({ ...base, retorno_id: "abc" }).success).toBe(false);
  });
});
