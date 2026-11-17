# Telas implementadas e lacunas

Os prints anexados não estavam no disco deste ambiente. O mapa abaixo cruza o MVP pedido com o guia público do ControleOdonto (agenda por profissional e consultório, fila, fluxo, prontuário, orçamentos, retornos e lembretes) e com as cores medidas: menu `#0B244C` → `#173942`, item ativo `#2267B8`, botão `#0F4A9A`, fundo `#F2F3F5`.

## MVP

| Tela do ControleOdonto | No ControleClínico | Situação |
| --- | --- | --- |
| Login | `/entrar` | Pronta. Sem senha na interface. Cadastro público fechado. |
| Home com atalhos, agenda do dia, alertas e aniversariantes | `/` | Pronta, com os 8 alertas de uso. |
| Agenda por profissional | `/agenda` dia com colunas | Pronta, react-big-calendar. |
| Agenda por consultório | filtro de consultório | Pronta como filtro, não como recurso separado do calendário. |
| Fila de espera | painel da agenda | Pronta, com encaixe. |
| Mapa de disponibilidade | visão Mapa | Pronta, expediente x ocupação. |
| Novo agendamento e alteração | painel da agenda | Pronto, com conflito de horário. |
| Confirmação manual | situação Confirmado | Pronta. |
| Fluxo na clínica, lista e kanban | `/fluxo` | Pronto para o dia. Sem reconhecimento facial. |
| Pesquisa e cadastro de pacientes | `/pacientes` e `/pacientes/novo` | Prontos, com filtros sem agendamento e com alerta. |
| Prontuário: dados, evolução, questionário, orçamentos, atendimentos | `/pacientes/[id]` | Pronto. |
| Aniversariantes | `/pacientes/aniversariantes` | Pronto. |
| Odontograma por especialidade | aba no prontuário | Pronto com react-advanced-odontogram, só se a unidade ligar. |
| Orçamentos em aberto, aguardando, contratados | `/orcamentos` | Pronto. |
| Procedimentos realizados e baixa | `/procedimentos` | Pronto. |
| Contrato com datas | aprovação do orçamento | Pronto. |
| Controle de retornos | `/retornos` | Pronto. |
| Lembretes WhatsApp | `/lembretes` | Pronto no mock. Nenhum envio real. |
| Perfis e multi-clínica | administração e seletor | Pronto: organização, duas clínicas, cinco perfis, auditoria. |

## Básico, não o módulo completo

| Área | O que existe | O que ficou de fora |
| --- | --- | --- |
| Administração | clínica, consultórios, equipe, catálogo, auditoria | logo, 2FA, IP, feriados, horários indisponíveis, permissão fina por tela |
| Estoque | saldo, mínimo e movimentação | fornecedor, lote, compra, kit, patrimônio |
| Financeiro | a receber e recebido a partir do contrato | boleto, NFS-e, caixa, comissão, inadimplência, DRE |

## Fase 2

- Convênios e guias
- Documentos: atestado, prescrição e pedido de exame
- Arquivos, álbuns e prontuário confidencial
- Marketing, mala direta e campanhas
- Metas, ponto e comissionamento
- Compras, prótese e manutenção ortodôntica
- NFS-e, boletos, Serasa e conciliação
- WhatsApp, SMS e e-mail de verdade, atrás da mesma interface de provedor
- Relatórios de movimentação, APEX e dashboard de metas
- App do paciente e monitor de sala

A carga inicial deixa de propósito registros antigos inválidos (cadastro incompleto, orçamento parado, procedimento genérico, contrato invertido, falta sem contato, atendimento sem procedimento e procedimento sem baixa) para os alertas aparecerem. Formulários novos recusam repetir esses erros.
