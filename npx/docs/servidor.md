# Rodar 24 h

O `serve` precisa ficar ligado. Opções, da mais simples à mais robusta:

- **No seu computador:** `node src/cli.ts serve` num terminal. Se o computador dormir, os alertas param e voltam quando ele acordar.
- **pm2:** `npx pm2 start "node src/cli.ts serve" --name sem-planilhas && npx pm2 save`.
- **Docker:**

```Dockerfile
FROM node:24-alpine
WORKDIR /app
COPY . .
CMD ["node", "src/cli.ts", "serve"]
```

Monte `data/` num volume para não perder o banco.

- **Sem processo contínuo:** agende `node src/cli.ts tick` a cada minuto no cron do sistema. Os botões do Telegram não funcionam nesse modo (use `marcar`).
