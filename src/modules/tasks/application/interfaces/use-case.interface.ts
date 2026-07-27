/**
 * Every use case is a single-method object: one input, one output, one reason
 * to exist. Uniformity means a controller method is always the same three
 * lines, and it keeps the door open for generic decorators (timing, retries,
 * transactions) later.
 */
export interface UseCase<TInput, TOutput> {
  execute(input: TInput): Promise<TOutput>;
}

/** For use cases that genuinely take no input, e.g. a future `GetStats`. */
export interface NoInputUseCase<TOutput> {
  execute(): Promise<TOutput>;
}
