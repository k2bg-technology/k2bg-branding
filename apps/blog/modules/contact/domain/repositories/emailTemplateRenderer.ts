import type { Locale } from '../../../shared/locale';
import type { Contact } from '../entities/contact';

export interface EmailTemplateRenderer {
  renderOwnerNotification(contact: Contact): string;
  renderVisitorConfirmation(contact: Contact, locale: Locale): string;
}
