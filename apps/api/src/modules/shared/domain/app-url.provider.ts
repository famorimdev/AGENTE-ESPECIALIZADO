/** Port: public base URL of the web app, used to build links sent by email. */
export abstract class AppUrlProvider {
  abstract get(): string;
}
