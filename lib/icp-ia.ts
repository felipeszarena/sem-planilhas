/**
 * ICP organizado pela IA: a pessoa descreve o cliente ideal do jeito dela, e a
 * IA (com a chave dela, ou colando o pedido no Claude/ChatGPT) devolve o
 * perfil geral e os ICPs no formato da metodologia. Regras puras, sem I/O.
 */
import type { Icp } from "./icp.ts";
import { icpsDeArquivo, jsonDoArquivo, perfilDeArquivo, type Perfil } from "./prospeccao.ts";

export const MIN_TEXTO = 40;
export const MAX_TEXTO = 6000;

const atualEmTexto = (perfil: Perfil | null, icps: Icp[]) => {
  const linhas = perfil ? Object.entries(perfil).filter(([, v]) => typeof v === "string" && v.trim()).map(([k, v]) => `- ${k}: ${v}`) : [];
  const recortes = icps.map((i) => `- ${i.nome}: ${i.quem}`);
  return [linhas.length ? `Perfil atual:\n${linhas.join("\n")}` : "", recortes.length ? `ICPs atuais:\n${recortes.join("\n")}` : ""].filter(Boolean).join("\n\n");
};

/** O pedido com a metodologia do Sem Planilhas. Serve para a chave de API e para colar na IA da pessoa. */
export function pedidoOrganizarIcp(texto: string, perfil: Perfil | null = null, icps: Icp[] = []): string {
  const atual = atualEmTexto(perfil, icps);
  return `Você ajuda a organizar o cliente ideal (ICP) de um negócio no Sem Planilhas, um sistema de prospecção.

Como o sistema pesquisa: ele procura empresas que acabaram de viver um fato público recente (o "sinal") que mostra que precisam do que a pessoa vende agora. Toda empresa precisa de um fato com data e o link da fonte; sem prova, ela não entra. Por isso o perfil precisa dizer não só quem é o cliente, mas qual acontecimento procurar e onde esse acontecimento aparece.

A pessoa descreveu o cliente ideal assim:
"""
${texto.trim().slice(0, MAX_TEXTO)}
"""
${atual ? `\n${atual}\n` : ""}
Organize em português do Brasil, concreto e sem jargão, usando só o que a descrição permite deduzir (não invente casos, números ou clientes que ela não citou):

- vende: o que a pessoa vende e o que muda para quem compra (1 a 2 frases).
- bom: quem procurar: porte, setor, momento, região. Se a pessoa citou um cliente que deu certo, use.
- ruim: quem evitar.
- sinal: os acontecimentos públicos que mostram que a empresa precisa disso agora (lista curta separada por ponto e vírgula).
- onde: onde esses acontecimentos aparecem (sites de notícia, LinkedIn, Diário Oficial, Instagram, portais do setor…).
- abertura: a primeira mensagem, curta e humana, usando {nome}, {empresa} e {fato} (ex.: "Oi, {nome}! Vi que a {empresa} {fato}. …").
- icps: de 2 a 5 recortes que a descrição sustenta. Cada um com nome (até 40 letras), quem (quem procurar neste recorte), sinal e onde (só se forem diferentes do geral) e abertura (pode ficar vazia).

Responda só com JSON, sem texto antes ou depois, neste formato:
{"perfil":{"vende":"","bom":"","ruim":"","sinal":"","onde":"","abertura":"","icps":[{"nome":"","quem":"","sinal":"","onde":"","abertura":""}]}}`;
}

/** Lê a resposta da IA (JSON puro, ou dentro de um bloco ```json). */
export function lerIcpOrganizado(texto: string): { perfil: Perfil; icps: Icp[] } | null {
  const bloco = texto.match(/\{[\s\S]*\}/)?.[0] ?? texto;
  const raw = jsonDoArquivo(bloco) ?? jsonDoArquivo(texto);
  const perfil = perfilDeArquivo(raw);
  return perfil ? { perfil, icps: icpsDeArquivo(raw) } : null;
}

/** Demo: uma organização de exemplo, sem chamar IA. */
export function icpOrganizadoDeExemplo(texto: string): { perfil: Perfil; icps: Icp[] } {
  const resumo = texto.trim().replace(/\s+/g, " ").slice(0, 160);
  return lerIcpOrganizado(JSON.stringify({
    perfil: {
      vende: `O que você descreveu: ${resumo}`,
      bom: "Empresas que já vendem e estão num momento de virada (crescimento, mudança de público ou de nome).",
      ruim: "Quem decide só pelo menor preço ou muda de escopo toda semana.",
      sinal: "Abriu unidade nova; contratou o primeiro gerente de marketing; mudou de nome ou de sócio",
      onde: "LinkedIn dos fundadores, notícias de negócios regionais, Instagram da empresa",
      abertura: "Oi, {nome}! Vi que a {empresa} {fato}. Faz sentido conversarmos 15 minutos sobre isso?",
      icps: [
        { nome: "Empresas em expansão", quem: "Médias empresas abrindo unidade ou entrando em mercado novo." },
        { nome: "Negócios se reposicionando", quem: "Pequenas empresas que trocaram de nome, sócio ou público." },
      ],
    },
  }))!;
}
