# Metodologia

## Cliente ideal: as 8 perguntas

Faça uma de cada vez, em conversa. Se a resposta vier vaga, peça um exemplo real (um cliente que existiu).

1. **O que você vende, em uma frase?** → `negocio.oferta`
2. **Quem é o cliente que mais deu certo até hoje?** Setor, porte, momento. → `negocio.clienteIdeal`
3. **Que sinal mostra que alguém precisa de você agora?** Rodada, lançamento, contratação, expansão, troca de liderança, nova regulação. → entra em `negocio.clienteIdeal` e orienta a pesquisa
4. **Quem você não quer atender?** → `negocio.foraDoPerfil`
5. **Onde esse cliente aparece?** Portais do setor, aceleradoras, associações, eventos. → `negocio.fontes` e `clipping.feeds` (Google Notícias: `https://news.google.com/rss/search?q=<busca>+when:1d&hl=pt-BR&gl=BR&ceid=BR:pt-419`)
6. **Como você se apresenta em uma linha?** → `voce.nome`, `voce.frase`
7. **Que pergunta você faria para abrir conversa?** → base de `regua.posAceite` e `regua.followUp`
8. **Quantas abordagens por dia e em que horário?** → `ritmo.metaDiaria`, `ritmo.inicio`, `ritmo.fim`

Depois, escreva as faixas (`foco` e `radar`) com as palavras da pessoa, monte a régua e mostre tudo em linguagem simples:

> Você vende X para Y. O sinal de agora é Z. Fica de fora W. A primeira mensagem será: "…".

Só grave com `salvar_config` depois do "pode". Use `ler_config` para partir do que já existe.

### Régua de mensagens

Variáveis: `{nome}` (primeiro nome do contato), `{gatilho}`, `{empresa}`, `{seu_nome}`, `{sua_frase}`, `{pergunta}`.

- **Convite**: curto, cita o gatilho, sem pitch. `Oi, {nome}! Vi {gatilho}. Sou {seu_nome}, {sua_frase}. Topa conectar?`
- **Pós-aceite**: agradece e faz a pergunta. `Obrigado por aceitar, {nome}. {pergunta}`
- **Follow-up** (2 dias sem resposta): retoma a pergunta, sem cobrar.

## ICPs: recortes do cliente ideal

O cliente ideal das 8 perguntas é o **geral**. Um ICP estreita esse geral para uma pesquisa específica (ex.: "SaaS que acabou de captar", "estúdio de games com edital"). No config, em `icps`:

```json
{ "id": "saas-pos-seed", "nome": "SaaS pós-seed", "clienteIdeal": "quem procurar neste recorte", "sinal": "opcional", "fontes": ["opcional"], "feeds": [], "convite": "opcional" }
```

Campo ausente usa o do geral. A pesquisa geral roda todo dia; a de um ICP, quando a pessoa pedir (`sem-planilhas pesquisar --icp=saas-pos-seed` ou pelo `brief_da_pesquisa`). Toda empresa guarda de qual ICP veio.

## Rubrica de fit (0 a 100)

| Critério | Peso | Pergunta |
|---|---|---|
| Perfil | 35 | Setor, porte e modelo batem com o cliente que mais deu certo? |
| Momento | 35 | O gatilho é recente (até 90 dias) e é um dos sinais da pergunta 3? |
| Acesso | 15 | Há uma pessoa decisora identificada (nome e cargo)? |
| Prova | 15 | O gatilho tem fonte primária ou veículo confiável, com link? |

- **70 ou mais e dentro do perfil** → `foco`
- **40 a 69**, ou cedo/maduro demais → `radar`
- **Abaixo de 40**, ou bate em "fora do perfil" → não adicione

## Rotina do dia

1. `fila_do_dia` com limite 2: mostre empresa, gatilho com link e a mensagem de convite.
2. A pessoa aborda e conta o que fez → `marcar` com `abordei`, `adiar`, `descartar` ou `qualificar`.
3. Quando alguém aceitar → `marcar aceitou` e mostre a mensagem pós-aceite.
4. Quando responder → `marcar respondeu`. Quem não responde em 2 dias volta para follow-up (a reativação do Sem Planilhas cuida disso).
