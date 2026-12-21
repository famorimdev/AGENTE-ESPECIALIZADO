import { BadRequestException } from "@nestjs/common";

export const INVALID_TOKEN_MESSAGE = "This link is invalid or has expired.";

/** Missing, malformed or unusable tokens all look the same to the caller. */
export function invalidTokenException(): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    code: "INVALID_TOKEN",
    message: INVALID_TOKEN_MESSAGE,
  });
}
