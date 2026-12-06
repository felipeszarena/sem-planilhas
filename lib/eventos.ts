/** Eventos dos webhooks de saída. Sem dependências: usado também na tela. */
export const EVENTOS = {
  "empresa.nova": "Empresa nova na fila (pesquisa, sua IA ou à mão)",
  "empresa.abordada": "Você marcou Abordei",
  "empresa.respondeu": "A empresa respondeu",
  "empresa.lead": "A empresa virou lead no funil",
  "lead.novo": "Lead novo (formulário, à mão ou vindo da prospecção)",
  "proposta.aceita": "Proposta aceita pelo cliente",
  "contrato.assinado": "Contrato assinado pelo cliente",
  "parcela.paga": "Parcela marcada como paga",
} as const;
export type Evento = keyof typeof EVENTOS;
export const LISTA_EVENTOS = Object.keys(EVENTOS) as Evento[];
