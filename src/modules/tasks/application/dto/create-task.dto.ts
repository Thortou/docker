/**
 * Input contract for CreateTask.
 *
 * Declared as a plain interface rather than `z.infer<typeof schema>`: the Zod
 * schema lives in the presentation layer, and inferring from it here would
 * make application depend on presentation and invert the dependency arrow.
 * The two are kept in step by a compile-time check in the validators file.
 *
 * The explicit `| undefined` on optional members is required by
 * `exactOptionalPropertyTypes`: without it, `{ description: undefined }` — the
 * shape Zod actually produces for an absent optional — is not assignable.
 */
export interface CreateTaskDto {
  readonly title: string;
  readonly description?: string | null | undefined;
  readonly completed?: boolean | undefined;
}
