import { z } from 'zod/v3';

import { formatMessage } from '../../../i18n/formatMessage';
import type { Translations } from '../../../i18n/types';

const MESSAGE_MAX_LENGTH = 1000;

export interface Contact {
  name: string;
  email: string;
  message: string;
}

export function createContactSchema(
  messages: Translations['contact']['form']['validation']
): z.ZodType<Contact> {
  return z.object({
    name: z.string().min(1, messages.nameRequired),
    email: z
      .string()
      .min(1, messages.emailRequired)
      .email(messages.emailInvalid),
    message: z
      .string()
      .min(1, messages.messageRequired)
      .max(
        MESSAGE_MAX_LENGTH,
        formatMessage(messages.messageTooLong, { max: MESSAGE_MAX_LENGTH })
      ),
  });
}
