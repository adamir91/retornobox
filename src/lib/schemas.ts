import { z } from "zod";
import { calcularDataVencimento } from "@/lib/dates";
import { normalizarPlaca, normalizarTelefone, placaEhValida, telefoneEhValido } from "@/lib/normalize";

/** Data no formato DATE (YYYY-MM-DD), validando também a existência do dia. */
export const dataSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD")
  .refine((valor) => {
    try {
      calcularDataVencimento(valor, 0);
      return true;
    } catch {
      return false;
    }
  }, "Data inválida");

/** Placa normalizada (maiúscula, sem pontuação), aceitando formato antigo e Mercosul. */
export const placaSchema = z
  .string()
  .refine(placaEhValida, "Placa inválida. Use o formato ABC1234 ou ABC1D23.")
  .transform(normalizarPlaca);

const textoCurtoOpcional = z
  .string()
  .trim()
  .max(200, "Texto deve ter no máximo 200 caracteres")
  .transform((valor) => valor || undefined)
  .optional();

const telefoneOpcional = z
  .string()
  .trim()
  .transform((valor) => valor || undefined)
  .refine((valor) => valor === undefined || telefoneEhValido(valor), {
    message: "Telefone inválido. Informe DDD + número com DDI 55.",
  })
  .transform((valor) => (valor === undefined ? undefined : normalizarTelefone(valor)))
  .optional();

const emailOpcional = z
  .string()
  .trim()
  .transform((valor) => valor || undefined)
  .pipe(z.union([z.undefined(), z.email("E-mail inválido")]))
  .optional();

const uuidSchema = z.uuid("Informe um UUID válido");

const textoObrigatorio = (campo: string) =>
  z.string().trim().min(1, `${campo} é obrigatório`).max(200, `${campo} deve ter no máximo 200 caracteres`);

const valorOpcional = z
  .number()
  .nonnegative("O valor não pode ser negativo")
  .max(9999999999.99, "O valor excede o limite de numeric(12,2)")
  .optional();

export const clienteSchema = z.object({
  nome: textoObrigatorio("Nome do cliente"),
  telefone: telefoneOpcional,
  email: emailOpcional,
});

export const veiculoSchema = z.object({
  placa: placaSchema,
  marca: textoCurtoOpcional,
  modelo: textoCurtoOpcional,
  cor: textoCurtoOpcional,
});

export const atendimentoSchema = z
  .object({
    cliente_id: uuidSchema.optional(),
    cliente_nome: clienteSchema.shape.nome.optional(),
    cliente_telefone: clienteSchema.shape.telefone,
    cliente_email: clienteSchema.shape.email,
    placa: veiculoSchema.shape.placa,
    veiculo_marca: veiculoSchema.shape.marca,
    veiculo_modelo: veiculoSchema.shape.modelo,
    veiculo_cor: veiculoSchema.shape.cor,
    servico_descricao: textoObrigatorio("Descrição do serviço"),
    valor: valorOpcional,
    data_servico: dataSchema.optional(),
    data_prevista: dataSchema,
    idempotency_key: uuidSchema,
  })
  .superRefine((dados, ctx) => {
    const temClienteExistente = dados.cliente_id !== undefined;
    const temClienteNovo = dados.cliente_nome !== undefined;

    if (temClienteExistente === temClienteNovo) {
      ctx.addIssue({
        code: "custom",
        path: ["cliente_id"],
        message: "Informe cliente_id OU cliente_nome (exclusivamente).",
      });
    }
  });

export const adiamentoSchema = z.object({
  retorno_id: uuidSchema,
  adiar_ate: dataSchema,
  motivo: textoCurtoOpcional,
});

export const conversaoSchema = z.object({
  retorno_id: uuidSchema,
  servico_descricao: textoObrigatorio("Descrição do serviço"),
  valor: valorOpcional,
  data_servico: dataSchema.optional(),
  data_prevista: dataSchema,
  idempotency_key: uuidSchema,
});

export type ClienteInput = z.infer<typeof clienteSchema>;
export type VeiculoInput = z.infer<typeof veiculoSchema>;
export type AtendimentoInput = z.infer<typeof atendimentoSchema>;
export type AdiamentoInput = z.infer<typeof adiamentoSchema>;
export type ConversaoInput = z.infer<typeof conversaoSchema>;
