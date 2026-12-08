export function downloadFile(name: string, content: string, type: "text/csv" | "application/json") {
  // The byte-order mark lets Excel read non-Latin merchant names in a CSV.
  const blob = new Blob(type === "text/csv" ? ["﻿", content] : [content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
