import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Locale } from '../../../i18n/settings';
import { ContactRateLimitExceededError } from '../../../modules/contact/use-cases';
import { contactFormAction } from './contactFormAction';

const {
  mockCreateEnforceContactRateLimitUseCase,
  mockCreateSendEmailUseCase,
  mockEnforceContactRateLimitExecute,
  mockHeaders,
  mockSendEmailExecute,
  mockVerify,
} = vi.hoisted(() => ({
  mockCreateEnforceContactRateLimitUseCase: vi.fn(),
  mockCreateSendEmailUseCase: vi.fn(),
  mockEnforceContactRateLimitExecute: vi.fn(),
  mockHeaders: vi.fn(),
  mockSendEmailExecute: vi.fn(),
  mockVerify: vi.fn(),
}));

vi.mock('next/headers', () => ({
  headers: mockHeaders,
}));

vi.mock('hcaptcha', () => ({
  verify: mockVerify,
}));

vi.mock('../../../infrastructure/di', () => ({
  createEnforceContactRateLimitUseCase:
    mockCreateEnforceContactRateLimitUseCase,
  createSendEmailUseCase: mockCreateSendEmailUseCase,
}));

vi.mock('../../../modules/contact/adapters/shared', () => ({
  contactLogger: {
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe('contactFormAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue({
      get: vi.fn().mockReturnValue('203.0.113.1, 198.51.100.1'),
    });
    mockVerify.mockResolvedValue({ success: true });
    mockCreateEnforceContactRateLimitUseCase.mockReturnValue({
      execute: mockEnforceContactRateLimitExecute,
    });
    mockCreateSendEmailUseCase.mockReturnValue({
      execute: mockSendEmailExecute,
    });
    mockEnforceContactRateLimitExecute.mockResolvedValue(undefined);
    mockSendEmailExecute.mockResolvedValue(undefined);
  });

  it('checks the rate limit with the hashed proxy-appended IP before verifying hCaptcha', async () => {
    const data = {
      name: 'John Doe',
      email: 'john@example.com',
      message: 'Test message',
      locale: 'ja' as const,
      token: 'valid-token',
      additionalField: 'Excluded from the validated contact',
    };

    await contactFormAction(data);

    const expectedIpHash =
      '7f60d869b36f6e64c0c99395754c14658bc62173eadceb489ea008ddfe76398d';
    expect(mockEnforceContactRateLimitExecute).toHaveBeenCalledWith({
      ipHash: expectedIpHash,
    });
    const [rateLimitCallOrder] =
      mockEnforceContactRateLimitExecute.mock.invocationCallOrder;
    const [hCaptchaCallOrder] = mockVerify.mock.invocationCallOrder;
    expect(rateLimitCallOrder).toBeLessThan(hCaptchaCallOrder);
    expect(mockSendEmailExecute).toHaveBeenCalledExactlyOnceWith({
      name: data.name,
      email: data.email,
      message: data.message,
      locale: 'ja',
    });
  });

  it('rejects invalid contact data before rate limiting, captcha verification, or email delivery', async () => {
    const data = {
      name: 'John Doe',
      email: 'invalid-email',
      message: 'Test message',
      locale: 'ja' as const,
      token: 'valid-token',
    };

    await expect(contactFormAction(data)).rejects.toThrow(
      JSON.stringify({ email: ['有効なEメールアドレスを入力してください'] })
    );

    expect(mockEnforceContactRateLimitExecute).not.toHaveBeenCalled();
    expect(mockVerify).not.toHaveBeenCalled();
    expect(mockSendEmailExecute).not.toHaveBeenCalled();
  });

  it('reports invalid contact data in the submitted locale', async () => {
    const data = {
      name: 'John Doe',
      email: 'invalid-email',
      message: 'Test message',
      locale: 'en' as const,
      token: 'valid-token',
    };

    await expect(contactFormAction(data)).rejects.toThrow(
      JSON.stringify({ email: ['Please enter a valid email address'] })
    );
  });

  it('rejects an unsupported locale before rate limiting, captcha verification, or email delivery', async () => {
    const data = {
      name: 'John Doe',
      email: 'john@example.com',
      message: 'Test message',
      locale: 'fr' as Locale,
      token: 'valid-token',
    };

    await expect(contactFormAction(data)).rejects.toThrow('Unsupported locale');

    expect(mockEnforceContactRateLimitExecute).not.toHaveBeenCalled();
    expect(mockVerify).not.toHaveBeenCalled();
    expect(mockSendEmailExecute).not.toHaveBeenCalled();
  });

  it('rejects failed captcha verification without sending an email', async () => {
    mockVerify.mockResolvedValue({ success: false });
    const data = {
      name: 'John Doe',
      email: 'john@example.com',
      message: 'Test message',
      locale: 'ja' as const,
      token: 'invalid-token',
    };

    await expect(contactFormAction(data)).rejects.toThrow(
      'captcha verification failed'
    );

    expect(mockSendEmailExecute).not.toHaveBeenCalled();
  });

  it('returns the user-facing message when the rate limit is exceeded', async () => {
    mockEnforceContactRateLimitExecute.mockRejectedValue(
      new ContactRateLimitExceededError()
    );
    const data = {
      name: 'John Doe',
      email: 'john@example.com',
      message: 'Test message',
      locale: 'ja' as const,
      token: 'valid-token',
    };

    await expect(contactFormAction(data)).rejects.toThrow(
      '送信回数の上限に達しました。しばらくしてからお試しください。'
    );

    expect(mockVerify).not.toHaveBeenCalled();
    expect(mockSendEmailExecute).not.toHaveBeenCalled();
  });
});
