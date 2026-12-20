import { describe, expect, it } from 'vitest';

import { type Contact, createContactSchema } from './contactSchema';

const messages = {
  nameRequired: 'name is required',
  emailRequired: 'email is required',
  emailInvalid: 'email is invalid',
  messageRequired: 'message is required',
  messageTooLong: 'at most {max} characters',
};

function createValidContact(overrides: Partial<Contact> = {}): Contact {
  return {
    name: 'Example Visitor',
    email: 'visitor@example.com',
    message: 'Hello',
    ...overrides,
  };
}

describe('createContactSchema', () => {
  it.each<{
    scenario: string;
    overrides: Partial<Contact>;
    field: keyof Contact;
    expectedMessage: string;
  }>([
    {
      scenario: 'an empty name',
      overrides: { name: '' },
      field: 'name',
      expectedMessage: 'name is required',
    },
    {
      scenario: 'an empty email',
      overrides: { email: '' },
      field: 'email',
      expectedMessage: 'email is required',
    },
    {
      scenario: 'a malformed email',
      overrides: { email: 'invalid-email' },
      field: 'email',
      expectedMessage: 'email is invalid',
    },
    {
      scenario: 'an empty message',
      overrides: { message: '' },
      field: 'message',
      expectedMessage: 'message is required',
    },
    {
      scenario: 'a 1001-character message',
      overrides: { message: 'a'.repeat(1001) },
      field: 'message',
      expectedMessage: 'at most 1000 characters',
    },
  ])(
    'rejects $scenario with the supplied message',
    ({ overrides, field, expectedMessage }) => {
      const sut = createContactSchema(messages);

      const result = sut.safeParse(createValidContact(overrides));

      expect(result.error?.flatten().fieldErrors[field]).toContain(
        expectedMessage
      );
    }
  );

  it('accepts a 1000-character message', () => {
    const sut = createContactSchema(messages);

    const result = sut.safeParse(
      createValidContact({ message: 'a'.repeat(1000) })
    );

    expect(result.success).toBe(true);
  });
});
