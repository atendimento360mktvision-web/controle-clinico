# ControleClínico

Sistema web de gestão para clínicas em geral, no visual e no fluxo do ControleOdonto, sem ficar preso à odontologia. A interface está em português do Brasil.

O que entra no uso do dia: login com perfis, início, agenda, fluxo de hoje, pacientes e prontuário, questionários, aniversariantes, orçamentos, procedimentos com baixa, retornos e lembretes simulados. Estoque, financeiro e administração existem no básico. Odontograma só aparece quando a unidade liga a especialidade.

## Requisitos

- Node.js 22
- Postgres 16, compatível com Neon
- npm

## Subir localmente

```bash
npm install
cp .env.example .env
npm run db:setup
npm run dev -- --port 3847 --hostname 127.0.0.1
```

Abra http://127.0.0.1:3847/entrar

`npm run db:setup` aplica o schema e, se o banco estiver vazio, carrega a demonstração fictícia. `npm run db:setup -- --reset` apaga os dados e carrega de novo. Não use `--reset` em produção.

## Logins de demonstração

Senha de demonstração: `Horizonte-Demo-2026`

| Perfil | E-mail |
| --- | --- |
| Administrador das duas unidades | otavio.lemos@horizonte.exemplo |
| Gestor | paulo.nunes@horizonte.exemplo |
| Recepção | marina.duarte@horizonte.exemplo |
| Odontologia | helena.martins@horizonte.exemplo |
| Clínica geral | caio.nogueira@horizonte.exemplo |
| Financeiro | renata.figueiredo@horizonte.exemplo |
| Estética | livia.pacheco@horizonte.exemplo |

A senha não aparece na tela de login. O cadastro público está desligado. Troque a senha e o `BETTER_AUTH_SECRET` antes de publicar o endereço.

Os pacientes, telefones, CPFs e a clínica Rede Horizonte são fictícios.

## Testes

```bash
npm test
npm run test:e2e
```

## Deploy na Vercel Hobby, sem Git

O projeto usa um único cron diário (`0 11 * * *`, 8h em São Paulo) e não depende de funções que a Hobby não aceita. O schema não usa extensão fora do Postgres comum.

1. Crie um banco Neon e copie a connection string.
2. Na pasta do projeto, com a CLI autenticada (`vercel login`):

```bash
npx vercel link --yes --project controle-clinico
npx vercel env add DATABASE_URL
npx vercel env add BETTER_AUTH_SECRET
npx vercel env add BETTER_AUTH_URL
npx vercel env add CRON_SECRET
npx vercel env add MESSAGING_PROVIDER
```

`BETTER_AUTH_URL` é a URL https do deploy. `MESSAGING_PROVIDER` fica `mock`. `CRON_SECRET` é o valor que a Vercel envia no header do cron.

3. Aplique o schema no Neon, da sua máquina:

```bash
DATABASE_URL="postgres://..." npm run db:setup
```

4. Publique sem conectar o repositório:

```bash
npx vercel deploy --prod --yes
```

Não há segundo cron. Lembretes reais de WhatsApp não são enviados: a interface de provedor só tem o mock.

## O que o sistema impede

1. Tratamento contratado sem próximo horário, salvo alta registrada.
2. Orçamento em aberto ou aguardando aprovação sem acompanhamento por 7 dias.
3. Baixa sem contrato, fora da vigência, ou atendimento concluído com procedimento ainda em aberto.
4. Procedimento com nome genérico ou, quando a regra pede, sem dente FDI ou região.
5. Conclusão de atendimento sem procedimento.
6. Cadastro sem CPF válido, nascimento, telefone válido ou origem. Menor de idade exige responsável.
7. Contrato com data final anterior à inicial.
8. Falta sem reagendamento ou sem registro de contato.

Há também bloqueio de dois atendimentos no mesmo horário para o mesmo profissional ou consultório, e de horário fora do expediente, exceto encaixe.

O oitavo item foi fechado como falta sem reagendamento. Os arquivos de mapeamento citados no pedido não estavam disponíveis neste ambiente; a lista segue o que foi pedido e o guia público do ControleOdonto.

O checklist de telas está em [docs/checklist-telas.md](docs/checklist-telas.md).
