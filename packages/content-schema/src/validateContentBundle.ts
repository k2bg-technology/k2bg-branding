import { type ContentBundle, contentBundleSchema } from './schemas';

export type ContentBundleIssue = {
  item: string;
  field: string;
  message: string;
};

export type ContentBundleValidationResult =
  | { success: true; bundle: ContentBundle }
  | { success: false; issues: ContentBundleIssue[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

// Names an item by the identity its format gives it, read from the raw input:
// version 2 posts and pages by id and locale, every other item by id.
function identifyItem(
  input: unknown,
  collection: string,
  index: number
): string {
  const indexed = `${collection}[${index}]`;
  if (!isRecord(input)) return indexed;
  const entries = input[collection];
  const entry: unknown = Array.isArray(entries) ? entries[index] : undefined;
  if (!isRecord(entry) || !isNonEmptyString(entry.id)) return indexed;

  const isLocalized =
    input.formatVersion === 2 &&
    (collection === 'posts' || collection === 'pages');
  if (!isLocalized) return `${collection}/${entry.id}`;
  if (!isNonEmptyString(entry.locale)) return indexed;
  return `${collection}/${entry.id}@${entry.locale}`;
}

export function validateContentBundle(
  input: unknown
): ContentBundleValidationResult {
  const result = contentBundleSchema.safeParse(input);
  if (result.success) return { success: true, bundle: result.data };

  const issues = result.error.issues.flatMap((issue) => {
    const paths =
      issue.code === 'unrecognized_keys'
        ? issue.keys.map((key) => [...issue.path, key])
        : [issue.path];

    return paths.map((path): ContentBundleIssue => {
      const [collection, key, ...fields] = path;
      if (collection === 'authors' && typeof key === 'string') {
        return {
          item: `authors/${key}`,
          field: fields.join('.'),
          message: issue.message,
        };
      }
      if (
        typeof collection === 'string' &&
        ['posts', 'pages', 'media', 'affiliates'].includes(collection) &&
        typeof key === 'number'
      ) {
        return {
          item: identifyItem(input, collection, key),
          field: fields.join('.'),
          message: issue.message,
        };
      }
      return { item: 'bundle', field: path.join('.'), message: issue.message };
    });
  });
  return { success: false, issues };
}
