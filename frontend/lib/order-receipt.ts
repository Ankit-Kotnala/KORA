import type { CheckoutOrder } from "@/lib/api";

type PdfLine = { text: string; size?: number; bold?: boolean };

const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);

function pdfText(value: string) {
  return value
    .replace(/₹/g, "INR ")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\\()]/g, "\\$&");
}

function makePdf(lines: PdfLine[]) {
  const encoder = new TextEncoder();
  const stream = lines.map((line, index) => {
    const y = 790 - index * 25;
    const font = line.bold ? "F2" : "F1";
    return `BT /${font} ${line.size ?? 11} Tf 48 ${y} Td (${pdfText(line.text)}) Tj ET`;
  }).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`,
  ];
  let document = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(document).length);
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = encoder.encode(document).length;
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) document += `${String(offset).padStart(10, "0")} 00000 n \n`;
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([encoder.encode(document)], { type: "application/pdf" });
}

export function downloadOrderReceipt(order: CheckoutOrder) {
  const isTest = order.status === "test_paid";
  const lines: PdfLine[] = [
    { text: "KORA ORDER BILL / RECEIPT", size: 20, bold: true },
    { text: isTest ? "TEST PAYMENT - NO REAL PAYMENT WAS TAKEN" : "PAYMENT CONFIRMED", size: 10, bold: true },
    { text: "" },
    { text: `Order: ${order.orderNumber}`, bold: true },
    { text: `Date: ${new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(order.createdAt))}` },
    { text: `Payment: ${isTest ? "Razorpay test payment (simulated)" : "Paid"}` },
    { text: "" },
    { text: `Deliver to: ${order.address.recipient}` },
    { text: `${order.address.line1}${order.address.line2 ? `, ${order.address.line2}` : ""}` },
    { text: `${order.address.city}, ${order.address.state} ${order.address.pincode}` },
    { text: `Phone: ${order.address.phone}` },
    { text: "" },
    { text: "ITEMS", size: 12, bold: true },
    ...order.items.map((item) => ({ text: `${item.name} | Size ${item.size} | Qty ${item.quantity} | ${money(item.unitPricePaise * item.quantity)}` })),
    { text: "" },
    { text: `Items: ${money(order.subtotalPaise)}` },
    ...(order.couponCode ? [{ text: `Coupon ${order.couponCode}: -${money(order.discountPaise)}` }] : []),
    { text: `Shipping: ${money(order.shippingPaise)}` },
    { text: `Tax ${order.taxIncluded ? "included" : "added"}: ${money(order.taxPaise)}` },
    { text: `TOTAL: ${money(order.totalPaise)}`, size: 14, bold: true },
    { text: "" },
    { text: isTest ? "Sandbox receipt only. This is not a tax invoice or proof of a real purchase." : "Computer-generated bill / receipt. This is not a GST tax invoice." },
  ];
  const itemStart = lines.findIndex((line) => line.text === "ITEMS") + 1;
  const suffixStart = lines.findIndex((line, index) => index > itemStart && line.text === "");
  const availableItemLines = 31 - itemStart - (lines.length - suffixStart);
  if (availableItemLines >= 0 && order.items.length > availableItemLines) {
    const shownItems = Math.max(0, availableItemLines - 1);
    lines.splice(itemStart + shownItems, order.items.length - shownItems, { text: `And ${order.items.length - shownItems} more item(s); see order details in your account.` });
  }
  const blob = makePdf(lines);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `KORA-${order.orderNumber}-receipt.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
