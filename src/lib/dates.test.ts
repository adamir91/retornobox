import { describe, expect, it } from "vitest";
import {
  TIME_ZONE,
  calcularDataVencimento,
  fimMesSP,
  hojeSP,
  inicioMesSP,
} from "@/lib/dates";

describe("dates (America/Sao_Paulo)", () => {
  it("usa exclusivamente o fuso America/Sao_Paulo", () => {
    expect(TIME_ZONE).toBe("America/Sao_Paulo");
  });

  it("calcula hoje com virada de dia em São Paulo", () => {
    // 02:30 UTC do dia 23 ainda é 23:30 do dia 22 em São Paulo (UTC-3).
    expect(hojeSP(new Date("2026-12-23T02:30:00.000Z"))).toBe("2026-12-22");
    // 03:00 UTC do dia 23 já é meia-noite do dia 23 em São Paulo.
    expect(hojeSP(new Date("2026-12-23T03:00:00.000Z"))).toBe("2026-12-23");
    expect(hojeSP(new Date("2026-06-15T12:00:00.000Z"))).toBe("2026-06-15");
  });

  it("calcula início e fim do mês com virada de mês em São Paulo", () => {
    // 02:30 UTC de 01/03 ainda é 28/02 às 23:30 em São Paulo.
    expect(hojeSP(new Date("2026-03-01T02:30:00.000Z"))).toBe("2026-02-28");
    expect(inicioMesSP(new Date("2026-03-01T02:30:00.000Z"))).toBe("2026-02-01");
    expect(fimMesSP(new Date("2026-03-01T02:30:00.000Z"))).toBe("2026-02-28");

    expect(inicioMesSP("2026-02-15")).toBe("2026-02-01");
    expect(fimMesSP("2026-02-15")).toBe("2026-02-28");
    expect(fimMesSP("2024-02-10")).toBe("2024-02-29");
    expect(fimMesSP("2026-04-10")).toBe("2026-04-30");
    expect(fimMesSP("2026-12-10")).toBe("2026-12-31");
    expect(inicioMesSP("2026-01-31")).toBe("2026-01-01");
  });

  it("soma dias a uma data base (DATE) atravessando meses e anos", () => {
    expect(calcularDataVencimento("2026-12-23", 0)).toBe("2026-12-23");
    expect(calcularDataVencimento("2026-12-23", 30)).toBe("2027-01-22");
    expect(calcularDataVencimento("2026-12-23", 60)).toBe("2027-02-21");
    expect(calcularDataVencimento("2026-12-23", 90)).toBe("2027-03-23");
    expect(calcularDataVencimento("2026-12-23", 180)).toBe("2027-06-21");
    expect(calcularDataVencimento("2026-12-23", 365)).toBe("2027-12-23");
    expect(calcularDataVencimento("2024-01-01", 365)).toBe("2024-12-31");
    expect(calcularDataVencimento("2024-02-28", 1)).toBe("2024-02-29");
    expect(calcularDataVencimento("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("rejeita datas e quantidades de dias inválidas", () => {
    expect(() => calcularDataVencimento("23/12/2026", 30)).toThrow();
    expect(() => calcularDataVencimento("2026-02-30", 1)).toThrow();
    expect(() => calcularDataVencimento("2026-12-23", -1)).toThrow();
    expect(() => calcularDataVencimento("2026-12-23", 1.5)).toThrow();
    expect(() => inicioMesSP("2026-13-01")).toThrow();
    expect(() => fimMesSP("2026-00-10")).toThrow();
  });
});
