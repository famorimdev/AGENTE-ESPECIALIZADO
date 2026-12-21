# ADR 008 — Redefinição de senha (transação única e erro genérico)

## Status

Aceito (2026-12-21)

## Decisões

- **Transação única** (`PasswordChangeRepository.resetPassword`): consumo do token, troca do `password_hash` e revogação de todas as sessões commitam juntos; se qualquer passo falha, nada muda e o token continua utilizável. Isso substitui o uso de `TokenService.consume` previsto na ADR 007, que consome fora de transação.
- **Uso único sob concorrência**: um `UPDATE ... WHERE used_at IS NULL AND expires_at > now` trava a linha; as demais chamadas leem `used_at` preenchido e recebem `INVALID_TOKEN` (testado com 5 requisições simultâneas, uma única 204).
- **Erro genérico**: token desconhecido, expirado, usado, de outro tipo, ausente ou de conta não confirmada resultam no mesmo 400 `INVALID_TOKEN` ("This link is invalid or has expired."). O token só é aceito no corpo.
- **Validação antes do consumo**: política de senha (spec 002) e `passwordConfirmation` iguais são checadas no controller/DTO; erro devolve 400 `VALIDATION_ERROR` (campo `passwordConfirmation` para divergência) sem queimar o token. O hash bcrypt é calculado antes de abrir a transação e antes de conhecer a validade do token.
- **Sem sessão nova**: resposta 204 sem cookie; todas as sessões ativas da pessoa são revogadas.
- **Só conta confirmada**: o reset nunca confirma conta; token de conta não confirmada dá rollback e `INVALID_TOKEN`.
- **Email "Your password was changed"** (en-US, primeiro nome, data/hora UTC, link para `/auth/forgot-password`), enviado depois do commit; falha de envio é logada e não desfaz a troca.
- **Cliente**: token lido da query, mantido em estado e removido da URL com `replace`; confirmação validada no cliente e na API; link ausente/inválido mostra erro com link para `/auth/forgot-password`. Sucesso navega para `/auth/sign-in` com `state: { passwordChanged: true }`.
- **Duplicação consciente**: mensagens da política de senha e a regra no cliente espelham as da 004 em arquivos próprios para não acoplar com a spec 004; a API segue como fonte da verdade.

## Consequências

- A spec 006 (sign-in) deve exibir o aviso "password changed" quando `location.state.passwordChanged` for verdadeiro; hoje sign-in é placeholder e a navegação é verificada apenas pela URL.
- O E2E não consegue entrar com a nova senha (sem endpoint de sign-in nesta spec): a troca é verificada no banco com `pgcrypto` (`crypt`), e o login real fica coberto pela spec 006.
- Sem rate limiting no endpoint (adiado, como nas demais rotas públicas).
