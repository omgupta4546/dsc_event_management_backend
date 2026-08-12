import dotenv from 'dotenv';
dotenv.config();

/**
 * Exchange the GMAIL_REFRESH_TOKEN for a temporary Access Token.
 * POST request to 'https://oauth2.googleapis.com/token'.
 * @returns {Promise<string>} The access token.
 */
const getAccessToken = async () => {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = process.env;

  if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN) {
    throw new Error(
      'Missing Gmail OAuth credentials in environment variables (GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN).'
    );
  }

  const url = 'https://oauth2.googleapis.com/token';
  const params = {
    client_id: GMAIL_CLIENT_ID,
    client_secret: GMAIL_CLIENT_SECRET,
    refresh_token: GMAIL_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  };

  try {
    console.log('[EmailService] Attempting to refresh Google OAuth2 Access Token...');
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params).toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Token exchange failed with status ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    if (!data.access_token) {
      throw new Error(`Response did not contain an access_token: ${JSON.stringify(data)}`);
    }

    console.log('[EmailService] Google OAuth2 Access Token successfully refreshed.');
    return data.access_token;
  } catch (error) {
    console.error('[EmailService] Error in getAccessToken:', error.message || error);
    throw error;
  }
};

/**
 * Construct raw RFC 2822 email payload and send via Gmail API via HTTPS.
 * @param {Object} options
 * @param {string} options.to Recipient email address
 * @param {string} options.subject Email subject line
 * @param {string} options.html HTML content of the email
 * @returns {Promise<Object>} Gmail API response
 */
export const sendEmail = async ({ to, subject, html }) => {
  const senderEmail = process.env.EMAIL_USER;

  if (!senderEmail) {
    throw new Error('EMAIL_USER is not defined in environment variables.');
  }

  try {
    const accessToken = await getAccessToken();

    // Construct the raw RFC 2822 MIME message
    // Safe UTF-8 encoding for Subject header
    const utf8Subject = `=?utf-8?B?${Buffer.from(subject).toString('base64')}?=`;
    
    const messageParts = [
      `From: ${senderEmail}`,
      `To: ${to}`,
      `Subject: ${utf8Subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=utf-8',
      '',
      html
    ];
    
    const rawMessage = messageParts.join('\r\n');

    // Base64url encode the raw message as required by the Gmail API
    const base64urlEncodedMessage = Buffer.from(rawMessage)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    console.log(`[EmailService] Sending email to ${to} via Gmail REST API...`);
    const response = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          raw: base64urlEncodedMessage,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gmail Send API failed with status ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    console.log(`[EmailService] Email successfully sent to ${to}. Message ID: ${data.id}`);
    return data;
  } catch (error) {
    console.error('[EmailService] Error in sendEmail utility:', error.message || error);
    throw error;
  }
};
