# Colocar o app no ar (Supabase + Vercel)

## 1. Supabase: o banco
1. Em supabase.com, **New project**. Nome: `agenda-clinica`. Região: **South America (São Paulo)**. Anote a senha do banco num lugar seguro.
2. Espere uns 2 minutos até o projeto ficar pronto.
3. Abra `supabase/schema.sql` e, na seção 7, troque `TROQUE-ESTE-CODIGO` pelo **código da clínica** (uma palavra que só a equipe sabe; é ela que libera o primeiro acesso).
4. No Supabase, **SQL Editor** → **New query** → cole o arquivo inteiro → **Run**. Deve aparecer "Success".
5. **Authentication** → **Sign In / Providers** → **Email**: desligue **Confirm email** e salve. (Deixe "Allow new users to sign up" ligado: o servidor só aceita quem é da equipe e tem o código.)
6. **Project Settings** → **API**: copie a **Project URL** e a chave **anon public**. NUNCA use a `service_role`.

Login: ninguém usa e-mail. Cada pessoa toca no próprio nome e digita a senha.
Primeiro acesso: "Primeira vez aqui?" → nome → código da clínica → cria a senha.
Esqueceu a senha: em Authentication → Users, apague o usuário da pessoa (ex.: `u-laura@agenda-clinica.app`); ela cria de novo com o código.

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
