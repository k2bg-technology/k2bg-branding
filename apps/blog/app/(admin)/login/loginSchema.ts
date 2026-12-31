import { z } from 'zod/v3';

import type { Translations } from '../../../i18n/types';

export interface LoginInput {
  email: string;
  password: string;
}

export function createLoginSchema(
  messages: Translations['login']['form']['validation']
): z.ZodType<LoginInput> {
  return z.object({
    email: z
      .string()
      .min(1, messages.emailRequired)
      .email(messages.emailInvalid),
    password: z.string().min(1, messages.passwordRequired),
  });
}
