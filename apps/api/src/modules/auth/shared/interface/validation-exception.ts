import { BadRequestException } from "@nestjs/common";
import type { FieldError } from "../../../shared/interface/validation.js";

/** 400 VALIDATION_ERROR with per-field errors (never includes submitted values). */
export function validationException(errors: FieldError[]): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    code: "VALIDATION_ERROR",
    message: "Validation failed",
    errors,
  });
}
