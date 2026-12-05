# Configuração

Tudo o que é do seu negócio fica no `sem-planilhas.config.json` (criado pelo `init`). Nada disso vai para o código.

## negocio

- **nome, oferta:** quem você é e o que vende, em uma frase. Vai no prompt da pesquisa.
- **clienteIdeal:** setor, momento e sinais de que a pessoa precisa de você agora. Quanto mais concreto, melhor a pesquisa. Ex.: "startups B2B que captaram pré-seed ou seed nos últimos 90 dias e ainda não têm site profissional".
- **foraDoPerfil:** quem não atender. O modelo descarta.
- **idioma:** das perguntas que o modelo escreve.

## faixas

Todo prospect entra como **foco** (cliente ideal hoje, régua completa) ou **radar** (contato leve, sem proposta). A fila manda foco antes de radar.

## regua

Três mensagens com campos entre chaves:

| Campo | De onde vem |
|---|---|
| `{nome}` | primeiro nome do contato |
| `{empresa}` | nome da empresa |
| `{gatilho}` | o fato da matéria (ex.: "a rodada seed de R$ 2 mi") |
| `{pergunta}` | pergunta específica que o modelo escreve para aquele fato |
| `{seu_nome}`, `{sua_frase}` | do bloco `voce` |

- **convite:** a nota de conexão (no LinkedIn, até 300 caracteres).
- **posAceite:** vai pronta quando você aperta "Aceitou o convite".
- **followUp:** chega na reativação.

Dica que funciona: depois do aceite, **pergunte, não venda**. Uma pergunta sobre a experiência da pessoa abre mais conversa do que apresentar o seu serviço.

## ritmo

| Campo | Padrão | O que é |
|---|---|---|
| metaDiaria | 72 | quantas abordagens por dia (só referência no relatório) |
| pesquisaPorDia | 80 | quantos prospects a pesquisa tenta trazer |
| inicio, fim | 8, 20 | janela dos alertas |
| intervaloMin | 20 | minutos entre alertas |
| porAlerta | 2 | prospects por alerta (12 h ÷ 20 min × 2 = 72) |
| horaReativacao | 9 | hora da rodada de reativação |
| diasParaReativar | 2 | dias sem resposta até voltar à fila |
| fuso | America/Sao_Paulo | fuso de todos os horários |

A pesquisa roda 2 horas antes do `inicio`.

## clipping

Lista de feeds RSS que alimenta a **pesquisa** e o **clipping diário de links** (sem IA). Para sites sem RSS, use a busca do Google Notícias:

```
https://news.google.com/rss/search?q=SUA+BUSCA+when:1d&hl=pt-BR&gl=BR&ceid=BR:pt-419
```
