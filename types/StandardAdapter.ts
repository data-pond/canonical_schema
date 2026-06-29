/*
 *   /*
 *    * Copyright (c) 2026 DataPond D-Library Pty Ltd. ("The Sanctuary")
 *    * Non-Profit Public Library — The World Library
 *    *
 *    * Licensed under the D-Open Code Sovereign Licence v1.0
 *    * https://registry.world.bibliotech.com/licence
 *    *
 *    * Technical Guardian ("The Shield"): Pond Enterprise Pty Ltd. (ACN 694 747 987)
 *    * All liability claims directed to Pond Enterprise Pty Ltd.
 *    * Modification automatically voids the certified liability protection.
 *    * Governing law: South Australia.
 *
 *
 */

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export interface StandardApiAdapter<TProps, TResult> {
  readonly apiId: string;
  readonly name: string;
  fetch(props: TProps): Promise<TResult>;
}

export interface StandardAdapter<
  TProps extends Record<string, string | null>,
  TApis extends Record<string, StandardApiAdapter<TProps, unknown>> = Record<string, StandardApiAdapter<TProps, unknown>>
> {
  readonly standardId: string;
  readonly uriScheme: string | null;
  readonly apis: TApis;
  normalize(value: string): string;
  display(value: string): string;
  validate(value: string | null | undefined): ValidationResult;
  toLinkedDataUri(value: string): string;
}
