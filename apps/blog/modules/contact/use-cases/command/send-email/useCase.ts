import { Locale } from '../../../../shared/locale';
import { Contact } from '../../../domain';
import type { EmailSender } from './emailSender';
import type { EmailTemplateRenderer } from './emailTemplateRenderer';

export interface SendEmailInput {
  name: string;
  email: string;
  message: string;
  locale: Locale;
}

const visitorSubjects: Record<Locale, (name: string) => string> = {
  [Locale.JA]: (name) => `${name} 様。お問合せいただきありがとうございます。`,
  [Locale.EN]: (name) => `Thank you for your inquiry, ${name}.`,
};

export class SendEmail {
  constructor(
    private readonly emailSender: EmailSender,
    private readonly emailTemplateRenderer: EmailTemplateRenderer
  ) {}

  async execute(input: SendEmailInput): Promise<void> {
    const contact = Contact.create(input);

    const ownerEmailBody =
      this.emailTemplateRenderer.renderOwnerNotification(contact);
    const visitorEmailBody =
      this.emailTemplateRenderer.renderVisitorConfirmation(
        contact,
        input.locale
      );

    const visitorSubject = visitorSubjects[input.locale](
      contact.name.getValue()
    );
    const ownerSubject = `${contact.name.getValue()} 様からお問合せが届きました。`;

    await this.emailSender.sendToOwner(ownerSubject, ownerEmailBody);
    await this.emailSender.sendToVisitor(
      contact,
      visitorSubject,
      visitorEmailBody
    );
  }
}
