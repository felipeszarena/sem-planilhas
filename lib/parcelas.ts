/**
 * Cópia do sistema de origem, sem alterações — ver
 * (regras puras, cópia em um sentido só).
 *
 * Parcelas de um contrato a partir da cláusula de pagamento (25/11/2026).
 * Antes o OS gerava sempre 40/30/30; agora lê o que o contrato diz:
 * "50% na assinatura e 50% na entrega", "em 4 parcelas mensais", "à vista".
 * O resultado é só a sugestão: o painel deixa conferir e editar antes de
 * gerar as faturas.
 *
 * Puro e sem imports de runtime: roda no painel e nos testes.
 */

export interface Parcela {
  /** Percentual do total (0–100). */
  percentual: number;
  /** Vencimento em dias a partir de hoje. */
  dias: number;
}

export interface SugestaoParcelas {
  parcelas: Parcela[];
  /** De onde veio: percentuais da cláusula, número de parcelas, à vista ou nada encontrado. */
  origem: "percentuais" | "quantidade" | "a-vista" | "padrao";
}

const NUMEROS: Record<string, number> = {
  uma: 1, duas: 2, dois: 2, tres: 3, três: 3, quatro: 4, cinco: 5, seis: 6,
  sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
};

const PAGAMENTO = /pagamento|pago|parcela|investimento|valor total|à vista|a vista/i;

/** Parcelas iguais, com o centavo que sobra na última; vencimentos a cada 30 dias. */
export function parcelasIguais(n: number): Parcela[] {
  const q = Math.max(1, Math.min(24, Math.round(n)));
  const base = Math.floor((100 / q) * 100) / 100;
  return Array.from({ length: q }, (_, i) => ({
    percentual: i === q - 1 ? Math.round((100 - base * (q - 1)) * 100) / 100 : base,
    dias: i * 30,
  }));
}

/** Lê a cláusula de pagamento (a primeira que fala de pagamento) e sugere as parcelas. */
export function sugerirParcelas(clausulas: { title: string; body: string }[] | null | undefined): SugestaoParcelas {
  const textos = (clausulas ?? []).filter((c) => PAGAMENTO.test(`${c.title} ${c.body}`)).map((c) => c.body);
  for (const texto of textos) {
    // Percentuais na ordem em que aparecem; para quando somam 100
    // (o que vem depois — multa de 2%, juros de 1% — fica de fora).
    const pcts = [...texto.matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*%/g)].map((m) => Number(m[1].replace(",", ".")));
    let soma = 0;
    const lidas: number[] = [];
    for (const p of pcts) {
      if (p <= 0 || soma + p > 100.001) break;
      lidas.push(p);
      soma += p;
      if (Math.abs(soma - 100) < 0.001) break;
    }
    if (lidas.length && Math.abs(soma - 100) < 0.001) {
      return { origem: "percentuais", parcelas: lidas.map((percentual, i) => ({ percentual, dias: i * 30 })) };
    }
    const qtd = /(\d{1,2}|uma|duas|dois|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\s*(?:\(\w+\)\s*)?(?:parcelas|vezes|pagamentos|presta[cç][oõ]es)/i.exec(texto);
    if (qtd) {
      const n = /^\d+$/.test(qtd[1]) ? Number(qtd[1]) : NUMEROS[qtd[1].toLowerCase()];
      if (n >= 1) return { origem: "quantidade", parcelas: parcelasIguais(n) };
    }
    if (/[àa] vista|parcela [úu]nica|pagamento [úu]nico/i.test(texto)) {
      return { origem: "a-vista", parcelas: [{ percentual: 100, dias: 0 }] };
    }
  }
  return { origem: "padrao", parcelas: [{ percentual: 100, dias: 0 }] };
}

/** Valores em reais de cada parcela (2 casas); a última leva o arredondamento. */
export function valoresParcelas(total: number, parcelas: Parcela[]): number[] {
  const centavos = Math.round(total * 100);
  const valores = parcelas.map((p) => Math.round((centavos * p.percentual) / 100));
  if (valores.length) valores[valores.length - 1] += centavos - valores.reduce((a, b) => a + b, 0);
  return valores.map((v) => v / 100);
}

/** Soma dos percentuais fecha 100%. */
export const fechaCem = (parcelas: Parcela[]) =>
  Math.abs(parcelas.reduce((s, p) => s + (Number.isFinite(p.percentual) ? p.percentual : 0), 0) - 100) < 0.01;
