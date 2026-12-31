import { format } from 'date-fns';
import path from 'path';

import { Locale } from '../../../../../shared/locale';
import type { Contact, EmailTemplateRenderer } from '../../../../domain';
import { generateHtmlTemplate, RepositoryError } from '../../../shared';

// Each path is spelled out, because the build includes a template in the
// deployed bundle only when it can read the file name from the code.
const visitorConfirmationTemplates: Record<Locale, string> = {
  [Locale.JA]: path.join(
    process.cwd(),
    'app',
    '_mail-templates',
    'contact.ja.hbs'
  ),
  [Locale.EN]: path.join(
    process.cwd(),
    'app',
    '_mail-templates',
    'contact.en.hbs'
  ),
};

export class HandlebarsEmailTemplateRenderer implements EmailTemplateRenderer {
  renderOwnerNotification(contact: Contact): string {
    try {
      return generateHtmlTemplate(
        path.join(
          process.cwd(),
          'app',
          '_mail-templates',
          'contact-notification.hbs'
        ),
        {
          ...sharedTemplateValues(contact),
          email: contact.email.getValue(),
          message: contact.message.getValue(),
        }
      );
    } catch (error) {
      throw new RepositoryError('Failed to render email template', error);
    }
  }

  renderVisitorConfirmation(contact: Contact, locale: Locale): string {
    try {
      return generateHtmlTemplate(
        visitorConfirmationTemplates[locale],
        sharedTemplateValues(contact)
      );
    } catch (error) {
      throw new RepositoryError('Failed to render email template', error);
    }
  }
}

function sharedTemplateValues(contact: Contact) {
  return {
    name: contact.name.getValue(),
    year: format(new Date(), 'yyyy'),
    companyLogoUrl: process.env.COMPANY_LOGO_URL ?? '',
  };
}
