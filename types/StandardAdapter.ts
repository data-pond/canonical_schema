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
