import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { sendJson, parseJsonBody } from '../../src/server/apiUtils.js';
import { PDFParse } from 'pdf-parse';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    const body = await parseJsonBody(req);
    if (!body || !body.fileData) {
      return sendJson(res, 400, { error: 'No PDF file data provided.' });
    }

    const fileName = typeof body.fileName === 'string' ? body.fileName : 'contract.pdf';
    let base64Data = body.fileData;

    // Strip Data URL scheme if present (e.g. data:application/pdf;base64,...)
    if (base64Data.includes(',')) {
      base64Data = base64Data.split(',')[1];
    }

    // Convert to buffer
    const buffer = Buffer.from(base64Data, 'base64');

    // Validate buffer size (Max 20MB)
    const MAX_SIZE_BYTES = 20 * 1024 * 1024;
    if (buffer.length > MAX_SIZE_BYTES) {
      return sendJson(res, 400, {
        error: 'PDF file is too large. Maximum supported file size is 20MB.',
      });
    }

    // Validate PDF magic bytes: '%PDF-'
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return sendJson(res, 400, {
        error: 'Invalid file format. Please upload a genuine PDF document.',
      });
    }

    // Extract text using PDFParse
    let textResult: { text: string; total: number };
    const parser = new PDFParse({ data: buffer });
    try {
      textResult = await parser.getText();
    } catch (parseErr: any) {
      console.error('[DealGuard PDF Extraction Error]:', parseErr?.message || parseErr);
      const msg = parseErr?.message?.toLowerCase() || '';
      if (msg.includes('password') || msg.includes('encrypted')) {
        return sendJson(res, 422, {
          error: 'This PDF is password-protected. Please upload an unlocked PDF contract.',
        });
      }
      return sendJson(res, 422, {
        error: 'Could not read text from this PDF. The document may be corrupted or unreadable.',
      });
    } finally {
      try {
        await parser.destroy();
      } catch {}
    }

    let rawText = textResult?.text || '';

    // Remove pagination artifacts like "-- 1 of 3 --" or excessive blank lines
    rawText = rawText
      .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (!rawText || rawText.length < 20) {
      return sendJson(res, 422, {
        error:
          'No readable text could be extracted from this PDF. It may be a scanned image or photo. Please paste the agreement text directly or use a text-based PDF.',
      });
    }

    // Check maximum contract character limit
    const MAX_CHARS = 100000;
    let truncated = false;
    let finalText = rawText;
    if (rawText.length > MAX_CHARS) {
      finalText = rawText.slice(0, MAX_CHARS);
      truncated = true;
    }

    return sendJson(res, 200, {
      success: true,
      text: finalText,
      pageCount: textResult.total || 1,
      charCount: finalText.length,
      fileName,
      fileSize: buffer.length,
      truncated,
    });
  } catch (error: any) {
    console.error('[DealGuard PDF Route Error]:', error);
    return sendJson(res, 500, {
      error: error?.message || 'An unexpected error occurred while processing the PDF.',
    });
  }
}
