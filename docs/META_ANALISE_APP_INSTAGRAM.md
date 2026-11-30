# Análise do App da Meta — Instagram Direct (Acesso Avançado)

Objetivo: liberar `instagram_manage_messages`, `instagram_manage_comments` e **Human Agent** para que clientes reais
(não só Testadores) cheguem ao Orvya. Feito **por app**: LocPress primeiro (já recebe eventos); depois IC Supra.

Situação medida no banco em 30/11/2026: LocPress 7 conversas / 107 eventos em 30 dias; IC Supra 0 eventos.
Textos para colar no painel estão em **inglês** (os analistas da Meta leem inglês). Tudo entre `[colchetes]` você preenche.

---

## 1. Antes de enviar (checklist)

| # | Item | Situação |
|---|---|---|
| 1 | App em modo **Ao vivo** (LocPress já está; IC: publicar) | LocPress ok · IC pendente |
| 2 | **Verificação da empresa** (Business Verification) do portfólio dono do app | IC: aguardando · LocPress: **conferir** |
| 3 | Política de privacidade pública que cite Instagram e Messenger | `/privacidade` atualizada neste commit (não publicada ainda) |
| 4 | URL de exclusão de dados: `https://orvyacrm.app/privacidade#exclusao` | ok |
| 5 | Ícone 1024 px, categoria, e-mail de contato no app | ícone em `docs/marca/orvya-icone-1024.png` |
| 6 | Pelo menos **1 regra de comentário** cadastrada em Automações da LocPress (hoje não existe nenhuma; sem ela o revisor não vê `instagram_manage_comments` funcionando) | **fazer antes de gravar** |
| 7 | Conta de teste do Orvya para o revisor (login com perfil gestor, só da LocPress) | **criar** |
| 8 | Conta de Instagram de teste (Testador) para o vídeo | usar @ de teste |
| 9 | Conferir no painel quais permissões o caso de uso "API do Instagram" mostra (a lista da Meta muda) | **conferir** |

Se o item 2 não estiver concluído, a Meta pode recusar o Acesso Avançado. Conferir em Configurações da empresa → Segurança → Verificação da empresa.

---

## 2. Descrição geral do app (campo "App details / how it works")

```
Orvya is a customer-relationship (CRM) tool used by [LocPress Saúde], a medical and hospital equipment
rental and sales company in Teresina, Brazil. The company connects ITS OWN Instagram professional account to
Orvya. Customers who send a Direct message to that account, or comment on its posts with a keyword, are
answered by the company's authorised staff from a shared inbox, and the conversation is moved to WhatsApp
for the quote and the sale. Orvya is not used to message people who have not contacted the company first,
and it does not collect data of people who never interacted with the account.
```

---

## 3. Justificativa por permissão (campo "Tell us how you use this permission")

### instagram_manage_messages
```
The company's staff use Orvya as a shared inbox for the Instagram Direct messages sent to the company's own
professional account. Orvya (1) receives the customer's message through the messages webhook, (2) shows it
to the staff, and (3) lets an authorised staff member reply. When someone writes for the first time, Orvya
also sends one automatic welcome message with quick-reply buttons (for example "Hospital beds", "CPAP");
when the customer taps one, Orvya replies with a link that opens a WhatsApp chat with the company about that
topic. Replies are sent only to people who messaged the account first and inside the allowed messaging window.
We do not send broadcasts or promotional messages.
```

### instagram_manage_comments
```
The company configures keywords (for example "catalog") in Orvya. When a comment on the company's own posts
contains one of them, Orvya receives the comment through the comments webhook and sends ONE private reply
to that commenter (Private Replies API, maximum one per comment, within 7 days) with the information
requested and a link to continue on WhatsApp. Orvya does not post public replies, hide, delete or moderate
comments, and it ignores comments that do not contain a configured keyword.
```

### Human Agent (feature)
```
When a customer writes and the company needs more than 24 hours to answer (for example after checking
equipment availability or preparing a rental quote), a real person from the sales team can reply up to
7 days later using the HUMAN_AGENT tag. Orvya only applies the tag to messages typed and sent manually by a
staff member, never to automatic or bulk messages. The send is blocked by the server after 7 days.
```

### instagram_basic and Business Asset User Profile Access
```
Orvya reads the company account's id, username and name to show which account is connected, and reads the
name and username of the person who messaged the account (only after that person sent a message) so the
staff can identify the customer in the inbox. This data is not used for any other purpose.
```

### pages_show_list, pages_read_engagement, business_management
```
The company's administrator connects the account by choosing, in Orvya, the Page that is linked to the
Instagram professional account. Orvya lists the Pages and linked Instagram accounts that the administrator's
system user can access (me/accounts) and stores the Page access token in a restricted table that no end
user can read. These permissions are used only to list and connect the company's own assets.
```

---

## 4. Instruções para o revisor (campo "Instructions for reviewer")

```
1. Open https://orvyacrm.app/login and sign in with: [e-mail de teste] / [senha de teste] (manager role,
   company "LocPress Saúde" only).
2. Open Conversas. The Instagram conversations carry the "Instagram" label.
3. From the Instagram account [@conta_de_teste] (added as Instagram Tester) send a Direct message to
   @locpress.saudeteresina. The message appears in Conversas within seconds and the account receives the
   welcome message with buttons. Tap a button: a WhatsApp link arrives.
4. In Orvya, reply to the conversation: the reply appears in the Instagram app.
5. Comment "[palavra-chave]" on the latest post: the commenter receives one private reply in Direct.
Privacy policy: https://orvyacrm.app/privacidade  ·  Data deletion: https://orvyacrm.app/privacidade#exclusao
```

---

## 5. Roteiro do vídeo de tela (um vídeo por permissão ou um só, com legendas)

Gravar em inglês nas legendas (ou voz). Mostrar sempre a barra de endereço. Tela dividida: computador (Orvya) e celular (Instagram) lado a lado ou alternando com corte limpo. Até ~4 min, sem cortes que escondam o resultado.

| Cena | O que mostrar | Permissão |
|---|---|---|
| 1 | Abrir `orvyacrm.app/login`, entrar com a conta de teste; mostrar Canais → Instagram Direct com a conta conectada | `pages_show_list`, `business_management`, `instagram_basic` |
| 2 | No celular, no app do Instagram, conta de teste envia "Olá" para @locpress.saudeteresina | `instagram_manage_messages` |
| 3 | No Orvya (Conversas) a mensagem aparece; no celular chega o menu com botões; tocar em um botão e abrir o link do WhatsApp recebido | `instagram_manage_messages` |
| 4 | Equipe responde pelo Orvya; mostrar a resposta chegando no Instagram do celular | `instagram_manage_messages` |
| 5 | Mostrar uma conversa antiga (24 h a 7 dias): campo de resposta da equipe com aviso de prazo; enviar e mostrar a mensagem recebida | Human Agent |
| 6 | Em Automações, mostrar a regra de comentário (palavra-chave e texto); no Instagram, comentar a palavra no post; mostrar a mensagem privada chegando | `instagram_manage_comments` |
| 7 | Mostrar `/privacidade` (seção de exclusão de dados) | política |

Dicas: celular em português mesmo (legendas em inglês explicam); fechar notificações pessoais; não mostrar dados de clientes reais; usar só contas de teste.

---

## 6. Perguntas de uso de dados (Data handling) — respostas sugeridas

- Quem é o controlador: a empresa cliente (LocPress / IC Supra); a VÉR7ICE é **operadora**.
- Onde ficam os dados: Supabase (São Paulo) e Vercel; arquivos em bucket privado.
- Compartilhamento: Meta; Anthropic **somente** se a empresa ligar o agente de IA. **Conferir** se o agente responde também no Instagram antes de marcar essa opção: se sim, declarar.
- Exclusão: e-mail em `/privacidade#exclusao`, resposta em 15 dias.

---

## 7. Fora deste pedido

- **Messenger** (webhook `page`, adicionado em 06/11) exige outras permissões (`pages_messaging`) e outra análise. Fica para depois.
- **WhatsApp** da IC Supra segue o caminho próprio (verificação da empresa → publicar app → tokens), ver `ANDAMENTO.md`.

## 8. Depois de aprovado

1. Conferir em Painel do app → Análise do app → Permissões e recursos: **Acesso Avançado** nas três.
2. Mandar uma mensagem de uma conta que **não** é Testadora e confirmar que chega ao Orvya.
3. Repetir o processo para o app da IC Supra e conectar em Canais.
