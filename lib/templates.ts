import type { ContractClause, ProposalResult, ProposalScopeItem } from "@/lib/types";

/**
 * Modelos prontos — o ponto de partida que tira o criativo da página em
 * branco. Placeholders resolvidos ao aplicar: {{CONTRATANTE}}, {{VALOR}},
 * {{CONTRATADA}}. Portado/adaptado de lib/contract-templates.ts e
 * dos modelos do sistema de origem, sem dados de nenhuma empresa.
 */

export interface ContractTemplate {
  key: string;
  label: string;
  description: string;
  clauses: ContractClause[];
}

export const CONTRACT_TEMPLATES: ContractTemplate[] = [
  {
    key: "servico",
    label: "Projeto fechado",
    description: "Escopo definido, pagamento por etapas, cessão após quitação.",
    clauses: [
      { title: "Objeto", body: "Prestação de serviços criativos pela CONTRATADA ({{CONTRATADA}}) à CONTRATANTE ({{CONTRATANTE}}), conforme escopo, entregas e cronograma descritos na proposta aceita, que integra este contrato." },
      { title: "Valor e pagamento", body: "O valor total dos serviços é de {{VALOR}}, pago em 40% na assinatura, 30% na aprovação da etapa principal e 30% na entrega final. Atrasos superiores a 10 (dez) dias suspendem o cronograma até a regularização." },
      { title: "Prazos e aprovações", body: "O cronograma inicia na data de assinatura. Cada rodada de aprovação prevê retorno da CONTRATANTE em até 3 (três) dias úteis; atrasos de retorno deslocam o cronograma na mesma proporção." },
      { title: "Revisões", body: "Estão incluídas 2 (duas) rodadas de revisão por entrega. Rodadas adicionais ou mudanças de escopo serão orçadas à parte, mediante aprovação prévia." },
      { title: "Propriedade intelectual", body: "Após a quitação integral, os direitos patrimoniais sobre as entregas finais aprovadas são cedidos à CONTRATANTE. A CONTRATADA pode exibir o trabalho em portfólio, salvo acordo em contrário por escrito." },
      { title: "Rescisão", body: "Qualquer parte pode rescindir mediante aviso de 15 (quinze) dias. Em caso de rescisão, são devidos os valores proporcionais ao trabalho executado até a data." },
    ],
  },
  {
    key: "mensal",
    label: "Plano mensal (fee)",
    description: "Horas ou entregas recorrentes por mês, renovação automática.",
    clauses: [
      { title: "Objeto", body: "Prestação contínua de serviços criativos pela CONTRATADA ({{CONTRATADA}}) à CONTRATANTE ({{CONTRATANTE}}), dentro do volume mensal combinado na proposta." },
      { title: "Valor mensal", body: "A CONTRATANTE pagará {{VALOR}} por mês, até o dia 10 (dez) de cada mês de serviço." },
      { title: "Volume e prioridades", body: "O volume não utilizado em um mês não é acumulado. Demandas acima do volume são orçadas à parte, mediante aprovação prévia." },
      { title: "Vigência e renovação", body: "Vigência de 3 (três) meses, renovada automaticamente por períodos iguais, salvo aviso de qualquer parte com 30 (trinta) dias de antecedência." },
      { title: "Propriedade intelectual", body: "Os direitos patrimoniais sobre as entregas de cada mês são cedidos à CONTRATANTE após o pagamento do respectivo mês." },
    ],
  },
  {
    key: "licenca",
    label: "Licença de uso (ilustração/foto)",
    description: "Obra licenciada por uso, prazo e território — sem cessão total.",
    clauses: [
      { title: "Objeto", body: "Licença de uso, pela CONTRATADA ({{CONTRATADA}}) à CONTRATANTE ({{CONTRATANTE}}), das obras descritas na proposta aceita." },
      { title: "Valor", body: "Pela licença e produção das obras, a CONTRATANTE pagará {{VALOR}}, conforme as parcelas registradas neste contrato." },
      { title: "Alcance da licença", body: "A licença é não exclusiva, válida por 2 (dois) anos, em território nacional, para os meios indicados na proposta. Usos fora desse alcance exigem nova licença." },
      { title: "Autoria", body: "Os direitos morais permanecem com a CONTRATADA, que deve ser creditada sempre que o meio permitir." },
      { title: "Rescisão", body: "O descumprimento do alcance da licença autoriza a rescisão imediata, sem prejuízo da cobrança pelo uso indevido." },
    ],
  },
];

export function contractTemplate(key: string | null | undefined): ContractTemplate {
  return CONTRACT_TEMPLATES.find((t) => t.key === key) ?? CONTRACT_TEMPLATES[0];
}

export function fillClauses(
  clauses: ContractClause[],
  vars: { contratante: string; contratada: string; valor: string }
): ContractClause[] {
  const fill = (s: string) =>
    s
      .replaceAll("{{CONTRATANTE}}", vars.contratante)
      .replaceAll("{{CONTRATADA}}", vars.contratada)
      .replaceAll("{{VALOR}}", vars.valor);
  return clauses.map((c) => ({ title: fill(c.title), body: fill(c.body) }));
}

export interface ProposalTemplate {
  key: string;
  label: string;
  style: "criativa" | "formal";
  intro: string;
  results: ProposalResult[];
  scope: ProposalScopeItem[];
  notes: string;
}

export const PROPOSAL_TEMPLATES: ProposalTemplate[] = [
  {
    key: "identidade",
    label: "Identidade visual",
    style: "criativa",
    intro: "Uma marca à altura do que vocês já entregam — para o cliente perceber o valor antes mesmo da primeira conversa.",
    results: [
      { value: "6 sem.", label: "Do kickoff à marca aplicada" },
      { value: "1 sistema", label: "Marca, social e papelaria no mesmo idioma" },
    ],
    scope: [
      { name: "Imersão e estratégia", description: "Conversa de alinhamento, referências e plataforma de marca.", price: 3000, flex: "fixo" },
      { name: "Identidade visual", description: "Logotipo, paleta, tipografia e elementos gráficos.", price: 6000, flex: "fixo" },
      { name: "Guia de marca", description: "PDF com regras de uso.", price: 1500, flex: "negociavel" },
      { name: "Templates de social media", description: "10 templates editáveis.", price: 1500, flex: "removivel" },
    ],
    notes: "Condição sugerida: 40% no aceite, 30% na aprovação da identidade e 30% na entrega.",
  },
  {
    key: "site",
    label: "Site / landing page",
    style: "formal",
    intro: "Um site que apresenta o trabalho com clareza e transforma visita em contato.",
    results: [{ value: "5 páginas", label: "Com CMS para publicar sozinho" }],
    scope: [
      { name: "Arquitetura e wireframes", price: 2000, flex: "fixo" },
      { name: "Design de interface", price: 4000, flex: "fixo" },
      { name: "Desenvolvimento", price: 4000, flex: "negociavel" },
      { name: "Textos (copywriting)", price: 1500, flex: "removivel" },
    ],
    notes: "Hospedagem e domínio por conta do cliente.",
  },
  {
    key: "ilustracao",
    label: "Ilustração",
    style: "criativa",
    intro: "Ilustrações autorais pensadas para a história que vocês querem contar.",
    results: [{ value: "12", label: "Ilustrações finais em alta resolução" }],
    scope: [
      { name: "Estudos e rascunhos", price: 1200, flex: "fixo" },
      { name: "Ilustrações finais", description: "Preço por lote de 12.", price: 4800, flex: "negociavel" },
      { name: "Capa", price: 1500, flex: "removivel" },
    ],
    notes: "Licença de uso por 2 anos incluída; cessão total orçada à parte.",
  },
];
