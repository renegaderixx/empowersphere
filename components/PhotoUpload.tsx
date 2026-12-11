"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clearInternPhoto, setInternPhoto } from "@/lib/photo-actions";

// Resizes the chosen image to a small square-ish avatar in the browser (max
// 400px, JPEG) before sending, so the stored data URL stays tiny.
function resizeToDataUrl(file: File, max = 400): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("no canvas"));
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => reject(new Error("bad image"));
    img.src = url;
  });
}

export function PhotoUpload({
  internId,
  hasPhoto,
}: {
  internId: string;
  hasPhoto: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const dataUrl = await resizeToDataUrl(file);
      const res = await setInternPhoto(internId, dataUrl);
      if (!res.ok) {
        setMsg(
          res.reason === "too-large"
            ? "That image is too large — try a smaller one."
            : "Couldn't save the photo. Check your access and try again."
        );
      } else {
        router.refresh();
      }
    } catch {
      setMsg("Couldn't read that image file.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onRemove() {
    setBusy(true);
    await clearInternPhoto(internId);
    router.refresh();
    setBusy(false);
  }

  return (
    <div className="pf-photo-ctl">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={onFile}
        style={{ display: "none" }}
      />
      <button
        className="btn mini"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? "Saving…" : hasPhoto ? "Change photo" : "Add photo"}
      </button>
      {hasPhoto && (
        <button className="btn mini" disabled={busy} onClick={onRemove}>
          Remove
        </button>
      )}
      {msg && <span className="pf-photo-msg">{msg}</span>}
    </div>
  );
}
