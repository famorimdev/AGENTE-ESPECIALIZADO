# ADR 006 — Sign-in com email e senha

## Status

Aceito (2026-12-21)

## Decisões

- **Resposta neutra**: email inexistente, senha errada e senha > 72 bytes respondem 401 `{ code: "INVALID_CREDENTIALS", message: "Invalid email or password." }`.
- **Tempo comparável**: um `bcrypt.compare` sempre executa; sem conta, compara contra um hash fictício gerado uma vez por instância e mantido em cache.
- **403 explícito só com senha correta**: `EMAIL_NOT_CONFIRMED` não vaza existência de conta a terceiros.
- **Ordem**: lookup -> compare -> checagem de confirmação -> `SessionService.create` (revoga a anterior, última sessão vence) -> email -> cookie. O email nunca antecede a sessão.
- **Email não bloqueia**: falha de envio é logada (userId e nome do erro) e o login segue. É aguardado (não em background), pois a latência pós-autenticação não revela nada.
- **Validação só de formato** no DTO (400 `VALIDATION_ERROR`); a política de senha não é reaplicada, para que mudanças futuras de política não travem contas antigas.
- **Porta**: `UserRepository.findCredentialsByEmail` é a única leitura que expõe `passwordHash`; o resultado nunca sai do caso de uso.
- **UI**: erros de credencial em `role="alert"` (form), erros de formato por campo com foco no primeiro inválido; sucesso grava o usuário no cache da sessão e navega para `/app` com `replace`. Aviso `role="status"` quando `location.state.passwordChanged` (contrato da spec 008).
- `AuthPlaceholderPage` removida (sem usos).

## Riscos e consequências

- Sem rate limiting/lockout, há exposição a força bruta (adiado para spec de proteção).
- O IP do email vem de `request.ip`; atrás de proxy exige `trust proxy` configurado, senão reflete o proxy.
- Implementações de `UserRepository` (fakes) precisam de `findCredentialsByEmail`.
