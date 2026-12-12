/**
 * Saves a generated file (a data or blob URL) to the device. On phones it opens the share sheet,
 * where "Save Image" puts a label in Photos; elsewhere, or if sharing is not possible, it downloads.
 */
export async function saveFile(url: string, filename: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await (await fetch(url)).blob();
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return "shared";
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return "cancelled";
      // Not allowed here (e.g. no recent tap): fall back to a download.
    }
  }
  const objectUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
  return "downloaded";
}
