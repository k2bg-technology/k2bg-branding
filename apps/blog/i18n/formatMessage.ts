const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

export function formatMessage(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(PLACEHOLDER_PATTERN, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder
  );
}
