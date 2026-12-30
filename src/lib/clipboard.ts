type ToastListener = (message: string) => void;

const toastListeners = new Set<ToastListener>();

export function subscribeToast(listener: ToastListener): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

export function notifyToast(message: string): void {
  for (const listener of toastListeners) {
    listener(message);
  }
}

export async function copyText(
  text: string,
  feedback = "Copied"
): Promise<boolean> {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
  }
  notifyToast(ok ? feedback : "Select the text and copy it");
  return ok;
}
