/**
 * Input contract for UpdateTask. Every field is optional — omitted fields are
 * left untouched — but the use case rejects a payload where all of them are
 * absent, because a no-op PATCH is almost always a client bug.
 *
 * See CreateTaskDto for why optional members spell out `| undefined`.
 */
export interface UpdateTaskDto {
  readonly title?: string | undefined;
  readonly description?: string | null | undefined;
  readonly completed?: boolean | undefined;
}
