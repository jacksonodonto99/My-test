# Colocar o app no ar (Supabase + Vercel)

## 1. Supabase: o banco
1. Em supabase.com, **New project**. Nome: `agenda-clinica`. Região: **South America (São Paulo)**. Anote a senha do banco num lugar seguro.
2. Espere uns 2 minutos até o projeto ficar pronto.
3. **SQL Editor** → **New query** → cole o arquivo `supabase/schema.sql` inteiro → **Run**. Deve aparecer "Success".
   Ele cria as tabelas, as regras e os 5 logins.
4. **Authentication** → **Sign In / Providers** → **Email**: desligue **Allow new users to sign up** e salve (ninguém de fora cria conta).
5. **Project Settings** → **API**: copie a **Project URL** e a chave **anon public**. NUNCA use a `service_role`.

Login: ninguém usa e-mail. Cada pessoa toca no próprio nome e digita a senha; depois o aparelho fica conectado.

| Quem | Senha |
|---|---|
| Recepção | recepcao123 |
| Dr. Gleuberson | gleuberson123 |
| Dra. Laiane | laiane123 |
| Dr. Jackson | jackson123 |
| Dra. Laura | laura123 |

Para trocar alguma senha: mude na seção 7 do `schema.sql` antes de rodar (rodar de novo apaga as consultas).

## 2. O app conhece o banco
Coloque a URL e a chave anon em `prototipo/config.js` (ou me passe que eu coloco) e salve no GitHub.

## 3. Vercel: o endereço
1. Em vercel.com, **Add New… → Project** → importe o repositório do GitHub.
2. **Root Directory**: `prototipo`. **Framework Preset**: Other. Sem comando de build.
3. **Deploy**. A Vercel dá um endereço tipo `agenda-clinica.vercel.app`.
4. Em **Settings → Git**, escolha o branch que vai para o ar (Production Branch).
   Daí em diante, cada mudança salva no GitHub vai pro ar sozinha.

## 4. Instalar no celular
- **iPhone**: abrir o endereço no **Safari** → botão Compartilhar → **Adicionar à Tela de Início**.
- **Android**: abrir no **Chrome** → menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
Cada pessoa entra uma vez com o próprio e-mail e senha; o aparelho lembra.
