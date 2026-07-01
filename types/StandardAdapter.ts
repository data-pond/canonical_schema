/*
 * /*
 *    * Copyright (c) 2026 DataPond D-Library Pty Ltd. ("The Sanctuary")
 *    * Non-Profit Public Library — The World Library
 *    * 
 *    * D-SAFE Certification issued by POND Enterprise.
 *    * Published under the D-Open Code Sovereign Licence v1.0 framework
 *    * DataPond D-Library All exclusive Right reserved on modifiying the code - CC Attribution to data pond, Non modifiable, Non Commercial.   
 *    * https://registry.world.bibliotech.com/licence
 *    * Source code donated to DataPond D-Library by it's author: data pond.
 *    
 *    * 
 *    * Technical Guardian ("The Shield"): Pond Enterprise Pty Ltd. (ACN 694 747 987)
 *    * All liability claims about D-SAFE certification issues coming from the published D-Safe direction must be addressed with Pond Enterprise Pty Ltd.
 *    * Code Modification automatically voids the certified liability protection provided by Pond Enterprise.
 *    
 *    */
 */
 */
 */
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
