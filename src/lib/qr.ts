import QRCode from "qrcode";

/**
 * Generate a QR code PNG buffer from a token.
 * Per §5: the QR encodes an OPAQUE TOKEN ONLY — never a clickable check-in URL.
 * (WhatsApp link-preview bots would otherwise auto-check-in everyone.)
 *
 * The token is a signed JWT binding the attendanceId, verified server-side
 * at the check-in endpoint. See src/lib/qr-token.ts.
 */
export async function renderQrPng(token: string): Promise<Buffer> {
  return QRCode.toBuffer(token, {
    type: "png",
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}
