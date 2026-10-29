/*
 * D-Open Code Sovereign Licence 1.1 · © 2026 Antoine LUCAS · SPDX-License-Identifier: LicenseRef-DOCSL-1.1
 * Non-commercial use of unmodified copies only. By using this file you accept the Licence, incl. USD 50M liquidated damages (s 16.4).
 * Full text: https://registry.worldbibliotech.com/licence and the LICENSE file · Contact: admin@pondenterprise.com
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
