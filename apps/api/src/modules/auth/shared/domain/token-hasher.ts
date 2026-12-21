/** Port: deterministic token hashing (only hashes are persisted or looked up). */
export abstract class TokenHasher {
  abstract hash(token: string): string;
}
