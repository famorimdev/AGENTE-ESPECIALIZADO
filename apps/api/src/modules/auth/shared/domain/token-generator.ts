/** Port: high-entropy opaque token generation (plain value; callers persist only its hash). */
export abstract class TokenGenerator {
  abstract generate(): string;
}
