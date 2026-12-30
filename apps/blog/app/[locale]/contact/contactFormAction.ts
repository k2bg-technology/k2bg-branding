'use server';

import { createHash } from 'node:crypto';

import { verify } from 'hcaptcha';
import { headers } from 'next/headers';

import { DEFAULT_LOCALE } from '../../../i18n/settings';
import { getTranslationsForLocale } from '../../../i18n/translations';
import {
  createEnforceContactRateLimitUseCase,
  createSendEmailUseCase,
} from '../../../infrastructure/di';
import { contactLogger } from '../../../modules/contact/adapters/shared';
import { ContactRateLimitExceededError } from '../../../modules/contact/use-cases';
import { type Contact, createContactSchema } from './contactSchema';

const UNKNOWN_CLIENT_IP = 'unknown';

function hashClientIp(clientIp: string) {
  return createHash('sha256').update(clientIp).digest('hex');
}

async function getClientIpHash() {
  const forwardedFor = (await headers()).get('x-forwarded-for');
  const proxyObservedClientIp =
    forwardedFor?.split(',').at(-1)?.trim() || UNKNOWN_CLIENT_IP;

  return hashClientIp(proxyObservedClientIp);
}

export async function contactFormAction(
  data: Contact & {
    token: string;
  }
): Promise<null> {
  const { token, ...visitor } = data;
  const translations = getTranslationsForLocale(DEFAULT_LOCALE).contact.form;

  const validatedFields = createContactSchema(
    translations.validation
  ).safeParse(visitor);

  if (!validatedFields.success) {
    throw new Error(
      JSON.stringify(validatedFields.error.flatten().fieldErrors)
    );
  }

  try {
    const enforceContactRateLimit = createEnforceContactRateLimitUseCase();
    await enforceContactRateLimit.execute({
      ipHash: await getClientIpHash(),
    });
  } catch (error) {
    if (error instanceof ContactRateLimitExceededError) {
      throw new Error(translations.rateLimitExceeded);
    }
    throw error;
  }

  const verifyResponse = await verify(
    process.env.H_CAPTCHA_SECRET || '',
    token
  );

  if (!verifyResponse.success) {
    contactLogger.error(
      { action: 'contactFormAction' },
      'hCaptcha verification failed'
    );
    throw new Error('captcha verification failed');
  }

  try {
    const sendEmail = createSendEmailUseCase();
    await sendEmail.execute(validatedFields.data);
    contactLogger.info(
      { action: 'contactFormAction' },
      'Contact email sent successfully'
    );
  } catch (err) {
    contactLogger.error(
      { err, action: 'contactFormAction' },
      'Failed to send contact email'
    );
    throw err;
  }

  return null;
}
