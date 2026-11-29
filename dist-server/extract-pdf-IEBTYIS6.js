import {
  enforceRateLimit
} from "./chunk-6CKQU4BV.js";
import {
  getSubscriptionStatus
} from "./chunk-LIIAKB2D.js";
import "./chunk-5HBBLWN6.js";
import {
  authenticateRequest
} from "./chunk-XU7JEELR.js";
import {
  parseJsonBody,
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/deals/extract-pdf.ts
var config = {
  runtime: "nodejs",
  api: {
    bodyParser: {
      sizeLimit: "35mb"
    },
    responseLimit: "10mb"
  },
  maxDuration: 60
};
async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader?.("Allow", "POST");
      return sendJson(res, 405, {
        error: "Method not allowed. Use POST.",
        code: "METHOD_NOT_ALLOWED",
        retryable: false
      });
    }
    let user = null;
    try {
      const authHeader = req.headers?.authorization || req.headers?.Authorization;
      user = await authenticateRequest(authHeader);
    } catch (authErr) {
      console.warn("[DealGuard] Auth verification warning in extract-pdf:", authErr);
    }
    if (!user) {
      return sendJson(res, 401, {
        error: "Authentication required. Please log in to extract PDF contracts.",
        code: "UNAUTHORIZED",
        retryable: false
      });
    }
    if (enforceRateLimit(req, res, user.id, { limit: 15, windowMs: 6e4, prefix: "extract-pdf" })) {
      return;
    }
    const subStatus = await getSubscriptionStatus(user.id);
    if (!subStatus.isPremium) {
      return sendJson(res, 403, {
        error: "An active subscription or free trial is required to extract PDF contracts.",
        code: "SUBSCRIPTION_REQUIRED",
        retryable: false
      });
    }
    let body = null;
    try {
      body = await parseJsonBody(req);
    } catch {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    if (!body || !body.fileData) {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    const rawFileName = typeof body.fileName === "string" ? body.fileName : "contract.pdf";
    const fileName = rawFileName.replace(/[\/\\]/g, "_").replace(/\.\./g, "_").replace(/[\x00-\x1f\x7f]/g, "").slice(0, 150) || "contract.pdf";
    let base64Data = body.fileData;
    if (typeof base64Data !== "string") {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    if (base64Data.includes(",")) {
      base64Data = base64Data.split(",")[1];
    }
    let buffer;
    try {
      buffer = Buffer.from(base64Data, "base64");
    } catch {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    if (!buffer || buffer.length === 0) {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    const MAX_SIZE_BYTES = 20 * 1024 * 1024;
    if (buffer.length > MAX_SIZE_BYTES) {
      return sendJson(res, 400, {
        error: "PDF file is too large. Maximum supported file size is 20MB.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    const header = buffer.subarray(0, Math.min(1024, buffer.length)).toString("latin1");
    if (!header.includes("%PDF-")) {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    let textResult = null;
    let parser = null;
    try {
      await import("pdf-parse/worker");
      const { PDFParse } = await import("pdf-parse");
      parser = new PDFParse({ data: buffer });
      textResult = await parser.getText();
    } catch (parseErr) {
      console.error("[DealGuard PDF Extraction Error]:", parseErr?.message || parseErr);
      const msg = (parseErr?.message || "").toLowerCase();
      if (msg.includes("password") || msg.includes("encrypted")) {
        return sendJson(res, 400, {
          error: "This PDF is password-protected. Please upload an unlocked PDF contract.",
          code: "PDF_PARSE_ERROR",
          retryable: false
        });
      }
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    } finally {
      if (parser) {
        try {
          await parser.destroy();
        } catch {
        }
      }
    }
    let rawText = (textResult?.text || "").trim();
    rawText = rawText.replace(/--\s*\d+\s+of\s+\d+\s*--/gi, "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    if (!rawText || rawText.length < 5) {
      return sendJson(res, 400, {
        error: "Unable to read this PDF. Please upload a valid PDF contract.",
        code: "PDF_PARSE_ERROR",
        retryable: false
      });
    }
    const MAX_CHARS = 1e5;
    let truncated = false;
    let finalText = rawText;
    if (rawText.length > MAX_CHARS) {
      finalText = rawText.slice(0, MAX_CHARS);
      truncated = true;
    }
    const pageCount = typeof textResult?.total === "number" && textResult.total > 0 ? textResult.total : Array.isArray(textResult?.pages) && textResult.pages.length > 0 ? textResult.pages.length : 1;
    return sendJson(res, 200, {
      text: finalText,
      charCount: finalText.length,
      pageCount,
      truncated,
      fileName,
      fileSize: buffer.length
    });
  } catch (error) {
    console.error("[DealGuard PDF Route Unexpected Error]:", error);
    return sendJson(res, 502, {
      error: "PDF extraction failed. Please try again.",
      code: "PDF_EXTRACTION_ERROR",
      retryable: true
    });
  }
}
export {
  config,
  handler as default
};
