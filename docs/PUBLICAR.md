# Colocar o app no ar (Supabase + Vercel)

## 1. Supabase: o banco
1. Em supabase.com, **New project**. Nome: `agenda-clinica`. Região: **South America (São Paulo)**. Anote a senha do banco num lugar seguro.
2. Espere uns 2 minutos até o projeto ficar pronto.
3. Abra `supabase/schema.sql` deste repositório e troque os 5 e-mails `...@TROQUE.com` (seção 7) pelos e-mails reais.
4. No Supabase, menu **SQL Editor** → **New query** → cole o arquivo inteiro → **Run**. Deve aparecer "Success".
5. Menu **Authentication** → **Users** → **Add user** → **Create new user**, uma vez para cada um dos 5 e-mails, com uma senha. Marque **Auto Confirm User**.
6. Menu **Authentication** → **Sign In / Providers** → em **Email**, desligue **Allow new users to sign up** (só entra quem você criou).
7. Menu **Project Settings** → **API**: copie a **Project URL** e a chave **anon public**. NUNCA use a `service_role`.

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
