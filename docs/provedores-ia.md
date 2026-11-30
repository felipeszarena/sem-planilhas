# Provedores de IA

A IA só entra numa etapa: ler as matérias do dia e dizer quem é cliente ideal, com a pergunta de abertura. Coleta, fila, alertas e reativação não usam IA.

Escolha um no `.env` com `SEM_PLANILHAS_AI`:

| Provedor | `.env` | Modelo padrão | Observação |
|---|---|---|---|
| Gemini | `SEM_PLANILHAS_AI=gemini` + `GEMINI_API_KEY` | gemini-2.5-flash | chave grátis em aistudio.google.com |
| Anthropic | `SEM_PLANILHAS_AI=anthropic` + `ANTHROPIC_API_KEY` | claude-opus-5-5 | console.anthropic.com |
| OpenAI | `SEM_PLANILHAS_AI=openai` + `OPENAI_API_KEY` | gpt-5-mini | platform.openai.com |
| Compatível com OpenAI | `openai` + `OPENAI_BASE_URL` | — | OpenRouter, Groq, Together… |
| Ollama (local, grátis) | `SEM_PLANILHAS_AI=ollama` | llama3.1 | rode `ollama serve` antes |

Troque o modelo com `SEM_PLANILHAS_MODEL`.

**Sem IA:** deixe `SEM_PLANILHAS_AI` vazio e use `sem-planilhas importar lista.csv` com as colunas `empresa, site, contato, cargo, linkedin, faixa, fit, gatilho, gatilho_url, mensagem`. O resto funciona igual.

**Custo:** uma chamada por dia, com até 200 títulos de matéria. Em modelos rápidos (Gemini Flash, GPT mini), centavos por mês.

**Regra de prova:** o prompt proíbe inventar empresa, valor ou link, e o código confere: se o `gatilho_url` não for de uma matéria que o Sem Planilhas leu, o prospect entra marcado "pesquisar mais" e não vai para a fila.
