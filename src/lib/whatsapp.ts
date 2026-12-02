export interface WhatsAppSendResult {
  sent: boolean;
  messageId?: string;
  error?: string;
}

export async function sendWhatsAppMessage(
  to: string,
  text: string
): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const token = process.env.WHATSAPP_TOKEN?.trim();

  if (!phoneNumberId || !token) {
    console.warn(
      'WhatsApp Cloud API credentials missing (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_TOKEN); message skipped.'
    );
    return { sent: false, error: 'Missing WhatsApp credentials' };
  }

  if (!/^\d+$/.test(phoneNumberId)) {
    console.error('Invalid WHATSAPP_PHONE_NUMBER_ID format.');
    return { sent: false, error: 'Invalid phone number ID' };
  }

  const trimmedTo = to.trim();
  const recipient = trimmedTo.includes('@')
    ? trimmedTo
    : trimmedTo.replace(/[^\d]/g, '');
  if (!recipient) {
    return { sent: false, error: 'Invalid recipient number' };
  }

  const endpoint = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { body: text },
      }),
    });

    const rawBody = await response.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    if (!response.ok) {
      console.error('WhatsApp Graph API error:', response.status, rawBody);
      return {
        sent: false,
        error: `Graph API HTTP ${response.status}`,
      };
    }

    const messages = parsed.messages as Array<{ id?: string }> | undefined;
    return {
      sent: true,
      messageId: messages?.[0]?.id,
    };
  } catch (error) {
    console.error('Failed to call WhatsApp Graph API:', error);
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}
