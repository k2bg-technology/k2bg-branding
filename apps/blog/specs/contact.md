# Contact Spec

## Purpose

The Contact module represents contact form submissions. It sends a confirmation email to the submitter in the language of the page the form was sent from, and a Japanese notification email with the submission to the operator.

## Problem & Outcome

- **User:** Readers who want to reach k2bg; the operator who must receive those inquiries.
- **Problem:** A reader needs reassurance their message was received; the operator needs to actually receive every submission.
- **Desired outcome:** The submitter gets a confirmation email in their language and the operator receives each submission.
- **Success signal:** Confirmation email deliverability; the operator receives a notification for every submission.
- **Non-goals:** Inbox / CRM storage and spam scoring. (Operator notification is **not** out of scope — it is a separate email; see Rules.)

## Scope

In scope:

- Submitter name, email, and message validation.
- Contact entity creation.
- Confirmation email generation in Japanese and English.
- Email sending through an output port.

Out of scope:

- Inbox / CRM storage.
- Spam scoring.
- A dedicated admin notification workflow beyond the notification email (e.g. routing to a ticketing system).

## Terms

| Term         | Definition                                       | Code identifier |
| ------------ | ------------------------------------------------ | --------------- |
| Contact      | Contact-form submission with visitor information | `Contact`       |
| Name         | Submitter's name                                 | `Name`          |
| Email        | Submitter's email address                        | `Email`         |
| Message      | Contact message body                             | `Message`       |
| Email Sender | Output port for email delivery                   | `EmailSender`   |
| Locale       | Language of the page the form was sent from      | `Locale`        |

## Rules

- A contact submission requires a valid name, email, and message.
- Email format validation belongs to the `Email` value object.
- The form sends the locale of its page. The server action rejects an unsupported locale before rate limiting, captcha verification, and email delivery, and uses the locale for its messages.
- The confirmation email has one subject and one mail template per locale, and goes to the submitter.
- The notification email is always Japanese and goes to the operator (the sender address) before the confirmation email is sent.
- Email delivery failures are surfaced as domain/use-case errors, not swallowed.

## Use Cases

### UC1 - Send confirmation email

Given a visitor submits valid contact form input  
When the contact email use case runs  
Then a `Contact` is created, the operator is notified in Japanese, and a confirmation email
in the submitted locale is sent.

Given the name is invalid  
When the contact email use case runs  
Then `InvalidNameError` is returned.

Given the email is invalid  
When the contact email use case runs  
Then `InvalidEmailError` is returned.

Given the message is invalid  
When the contact email use case runs  
Then `InvalidMessageError` is returned.

Given the email provider fails  
When the contact email use case runs  
Then `EmailSendFailedError` or the adapter error is returned.

## Contracts

| Operation   | Boundary | Request              | Response / Result | Errors                                                                                 |
| ----------- | -------- | -------------------- | ----------------- | -------------------------------------------------------------------------------------- |
| `SendEmail` | use case | name, email, message, locale | void on success   | `InvalidNameError`, `InvalidEmailError`, `InvalidMessageError`, `EmailSendFailedError` |

Permission:

- Public visitors may submit the contact form.

## Test Expectations

- Domain-unit tests cover name, email, message, and primitive conversion behavior.
- Acceptance tests cover the confirmation email in each locale, the notification email, and validation failures.
- Adapter tests cover AWS SES email sender behavior and failure mapping.
