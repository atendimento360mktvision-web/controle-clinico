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

A senha não aparece na tela de login. A tela inicial também cria conta e redefine senha. Sem `RESEND_API_KEY` e `EMAIL_FROM`, o link de redefinição fica só no log do servidor. Troque a senha e o `BETTER_AUTH_SECRET` antes de publicar o endereço.

Os pacientes, telefones, CPFs e a clínica Rede Horizonte são fictícios.

## Conta do dono e banco na Vercel

O `npm run build` roda antes `scripts/vercel-db.ts`. Na Vercel ele aplica as migrações pendentes, repara um seed que tenha quebrado no meio e, se o banco não tiver nenhuma clínica, carrega a demonstração **sem a senha pública** (os usuários fictícios existem só como equipe). Em produção a senha de demonstração do README não abre nenhuma conta.

Com `OWNER_EMAIL` e `OWNER_NAME` definidos na Vercel, o build garante a conta do dono como administrador das clínicas da demonstração (ou de uma clínica própria, se não houver demonstração). A conta nasce sem senha: o primeiro acesso é por **Esqueci minha senha** em `/esqueci-senha`. Sem `RESEND_API_KEY`, o link aparece no log da função na Vercel (`[redefinicao] ... link para ...`).

## Ícones

Os ícones vêm de um subconjunto da Material Symbols Outlined em `public/fonts`. Para usar um ícone novo, escreva o nome dele no código e rode `npm run icons` (precisa de `python3 -m pip install fonttools brotli`). O script monta a fonte a partir do pacote `material-symbols` do npm, sem depender do Google Fonts, e mantém o eixo FILL.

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

A home mostra o responsável de cada alerta da lista oficial:

1. Em tratamento sem agenda. O paciente não sai da consulta sem o próximo horário. Recepção.
2. Orçamento vencido parado. Ao vencer, renegocia ou cancela. Ao abrir um plano novo, o antigo não pode continuar aberto. Financeiro/comercial.
3. Procedimento sem baixa, ou tratamento terminado sem alta. Profissional.
4. Nome genérico (inclusive listas com `|`, "10 procedimentos clínicos", "Seção 1–18") ou sem dente/região. Profissional e quem cadastra a tabela.
5. Atendimento de tratamento sem procedimento lançado. Avaliação sem orçamento também conta. Profissional.
6. Telefone inválido, separado do cadastro: número zerado, 8 dígitos ou telefone de familiar no lugar do paciente. Recepção.
7. Cadastro incompleto: sem CPF, sem data de nascimento completa ou sem origem/captação. Recepção.
8. Contrato e datas: contrato não assinado com tratamento em andamento, baixa em data diferente do atendimento, ou agendamento pendente que nunca foi baixado. Recepção, financeiro e profissional.

Falta sem reagendamento ou contato continua como alerta extra do ControleClínico, fora dessa lista.

Há também bloqueio de dois atendimentos no mesmo horário para o mesmo profissional ou consultório, e de horário fora do expediente, exceto encaixe.

O checklist de telas está em [docs/checklist-telas.md](docs/checklist-telas.md).
