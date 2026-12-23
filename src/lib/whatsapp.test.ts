import { describe, expect, it } from "vitest";
import { gerarLinkWhatsApp } from "@/lib/whatsapp";

describe("whatsapp", () => {
  it("codifica acentos, espaços e pontuação na mensagem", () => {
    const mensagem = "Olá, seu retorno está agendado para amanhã!";
    expect(gerarLinkWhatsApp("(11) 98765-4321", mensagem)).toBe(
      `https://wa.me/5511987654321?text=${encodeURIComponent(mensagem)}`
    );
    expect(gerarLinkWhatsApp("11987654321", "Ação & revisão")).toContain("%C3%A7%C3%A3o%20%26%20revis%C3%A3o");
  });

  it("codifica caracteres especiais sem quebrar a URL", () => {
    const mensagem = "Peça: ABC1D23 + valor R$ 150,00? #agendar % desconto\nObrigado!";
    const link = gerarLinkWhatsApp("+55 11 3444-5566", mensagem);
    expect(link).toBe(`https://wa.me/551134445566?text=${encodeURIComponent(mensagem)}`);
    expect(link).toContain("%2B");
    expect(link).toContain("%24");
    expect(link).toContain("%3F");
    expect(link).toContain("%23");
    expect(link).toContain("%25");
    expect(link).toContain("%0A");
  });

  it("omite o parâmetro text quando não há mensagem", () => {
    expect(gerarLinkWhatsApp("(11) 98765-4321")).toBe("https://wa.me/5511987654321");
    expect(gerarLinkWhatsApp("(11) 98765-4321", "")).toBe("https://wa.me/5511987654321");
    expect(gerarLinkWhatsApp("(11) 98765-4321", "   ")).toBe("https://wa.me/5511987654321");
  });

  it("rejeita telefone inválido", () => {
    expect(() => gerarLinkWhatsApp("12345", "Olá")).toThrow(/Telefone inválido/);
  });
});
