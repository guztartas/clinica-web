export type WhatsAppSendResult = { id?: string };

export interface WhatsAppProvider {
  sendMessage(to: string, message: string): Promise<WhatsAppSendResult>;
  sendTemplate(
    to: string,
    templateName: string,
    language: string,
    parameters: string[],
  ): Promise<WhatsAppSendResult>;
}

const normalizeTo = (value: string) => value.replace(/\D/g, '');

export class WhatsAppCloudProvider implements WhatsAppProvider {
  constructor(
    private accessToken: string,
    private phoneNumberId: string,
    private apiBaseUrl: string,
  ) {}

  async sendMessage(to: string, message: string): Promise<WhatsAppSendResult> {
    const normalizedTo = normalizeTo(to);
    const response = await fetch(`${this.apiBaseUrl}/${this.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizedTo,
        type: 'text',
        text: { body: message },
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMessage =
        data?.error?.message || data?.message || 'WhatsApp API error';
      throw new Error(errorMessage);
    }

    return { id: data?.messages?.[0]?.id };
  }

  async sendTemplate(
    to: string,
    templateName: string,
    language: string,
    parameters: string[],
  ): Promise<WhatsAppSendResult> {
    const normalizedTo = normalizeTo(to);
    const response = await fetch(`${this.apiBaseUrl}/${this.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizedTo,
        type: 'template',
        template: {
          name: templateName,
          language: { code: language },
          components: [
            {
              type: 'body',
              parameters: parameters.map((text) => ({ type: 'text', text })),
            },
          ],
        },
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMessage = data?.error?.message || data?.message || 'WhatsApp API error';
      throw new Error(errorMessage);
    }

    return { id: data?.messages?.[0]?.id };
  }
}

export class ConsoleWhatsAppProvider implements WhatsAppProvider {
  async sendMessage(to: string, message: string): Promise<WhatsAppSendResult> {
    console.log(`[ConsoleWhatsApp] To: ${to}`);
    console.log(message);
    return { id: `console-${Date.now()}` };
  }

  async sendTemplate(
    to: string,
    templateName: string,
    language: string,
    parameters: string[],
  ): Promise<WhatsAppSendResult> {
    console.log(`[ConsoleWhatsApp] To: ${to}`);
    console.log(`Template: ${templateName} (${language})`);
    console.log(parameters.join(' | '));
    return { id: `console-${Date.now()}` };
  }
}

export function getWhatsAppProvider(): WhatsAppProvider {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const apiBaseUrl = process.env.WHATSAPP_API_BASE_URL || 'https://graph.facebook.com/v19.0';

  if (accessToken && phoneNumberId) {
    return new WhatsAppCloudProvider(accessToken, phoneNumberId, apiBaseUrl);
  }

  return new ConsoleWhatsAppProvider();
}
