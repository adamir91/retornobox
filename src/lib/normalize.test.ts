import { describe, expect, it } from "vitest";
import {
  normalizarPlaca,
  normalizarTelefone,
  placaEhValida,
  telefoneEhValido,
} from "@/lib/normalize";

describe("normalize (placa)", () => {
  it("normaliza placas antigas válidas", () => {
    expect(normalizarPlaca("ABC1234")).toBe("ABC1234");
    expect(normalizarPlaca("abc 1234")).toBe("ABC1234");
    expect(normalizarPlaca("abc-1234")).toBe("ABC1234");
    expect(normalizarPlaca("  abc.1.234  ")).toBe("ABC1234");
    expect(placaEhValida("abc-1234")).toBe(true);
  });

  it("normaliza placas Mercosul válidas", () => {
    expect(normalizarPlaca("ABC1D23")).toBe("ABC1D23");
    expect(normalizarPlaca("abc-1d23")).toBe("ABC1D23");
    expect(normalizarPlaca("ABC 1D23")).toBe("ABC1D23");
    expect(placaEhValida("abc1d23")).toBe(true);
  });

  it("rejeita placas inválidas", () => {
    for (const placa of ["", "AB1234", "ABCD123", "ABC12345", "ABC1D2", "ABC123D", "123ABC4"]) {
      expect(placaEhValida(placa)).toBe(false);
      expect(() => normalizarPlaca(placa)).toThrow(/Placa inválida/);
    }
  });
});

describe("normalize (telefone)", () => {
  it("normaliza telefones sem DDI, garantindo o prefixo 55", () => {
    expect(normalizarTelefone("(11) 98765-4321")).toBe("5511987654321");
    expect(normalizarTelefone("11987654321")).toBe("5511987654321");
    expect(normalizarTelefone("11 3444-5566")).toBe("551134445566");
    expect(normalizarTelefone("1134445566")).toBe("551134445566");
  });

  it("preserva telefones já com DDI 55", () => {
    expect(normalizarTelefone("+55 (11) 98765-4321")).toBe("5511987654321");
    expect(normalizarTelefone("55 11 3444-5566")).toBe("551134445566");
    expect(normalizarTelefone("5511987654321")).toBe("5511987654321");
    expect(normalizarTelefone("0055 11 98765-4321")).toBe("5511987654321");
    expect(telefoneEhValido("+55 11 98765-4321")).toBe(true);
  });

  it("rejeita telefones inválidos", () => {
    for (const telefone of ["", "123456789", "55112345678901234", "abc", "1234567890123456"]) {
      expect(telefoneEhValido(telefone)).toBe(false);
      expect(() => normalizarTelefone(telefone)).toThrow(/Telefone inválido/);
    }
  });
});
