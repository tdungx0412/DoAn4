"use client";

import { startTransition, useActionState, useState } from "react";
import { changePassword, removeAvatar, updateAvatar, updateProfile } from "@/app/actions/account";
import { Avatar } from "@/components/avatar";
import { Field } from "@/components/field";
import { btnPrimary, btnSecondary } from "@/components/ui";

export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);

  return (
    <form action={action} className="space-y-4">
      {state?.ok && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          Đã lưu họ tên.
        </p>
      )}
      <Field label="Họ và tên" name="name" autoComplete="name" defaultValue={state?.values?.name ?? name} errors={state?.errors?.name} />
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang lưu..." : "Lưu họ tên"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);

  return (
    <form action={action} className="space-y-4">
      {state?.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
        >
          {state.message}
        </p>
      )}
      <Field
        label="Mật khẩu hiện tại"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        errors={state?.errors?.currentPassword}
      />
      <Field
        label="Mật khẩu mới (ít nhất 8 ký tự, gồm chữ và số)"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        errors={state?.errors?.newPassword}
      />
      <Field
        label="Nhập lại mật khẩu mới"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        errors={state?.errors?.confirmPassword}
      />
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang đổi..." : "Đổi mật khẩu"}
      </button>
    </form>
  );
}

const AVATAR_SIZE = 256;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

/** Cắt giữa ảnh thành hình vuông 256x256 rồi nén JPG: file nhẹ, đúng chiều chụp và không còn dữ liệu ẩn (vị trí chụp...). */
async function cropToSquare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no-canvas");
    ctx.fillStyle = "#fff"; // ảnh PNG trong suốt không bị đen
    ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no-blob"))), "image/jpeg", 0.85));
  } finally {
    bitmap.close();
  }
}

export function AvatarForm({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [state, upload, uploading] = useActionState(updateAvatar, undefined);
  const [removeState, remove, removing] = useActionState(removeAvatar, undefined);
  const [localError, setLocalError] = useState("");
  const [cropping, setCropping] = useState(false);
  const busy = uploading || removing || cropping;
  const shown = localError ? { ok: false, message: localError } : state ?? removeState;

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = ""; // cho phép chọn lại cùng một file
    if (!file) return;
    setLocalError("");
    if (file.size > MAX_SOURCE_BYTES) return setLocalError("Ảnh quá lớn (tối đa 10 MB).");
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setLocalError("Chỉ nhận ảnh PNG, JPG hoặc WebP.");

    setCropping(true);
    try {
      const blob = await cropToSquare(file);
      const body = new FormData();
      body.set("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      startTransition(() => upload(body));
    } catch {
      setLocalError("Không đọc được ảnh này. Hãy thử ảnh khác.");
    } finally {
      setCropping(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} avatarUrl={avatarUrl} size="lg" />
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <label className={`${btnSecondary} cursor-pointer`}>
              {busy ? "Đang xử lý..." : avatarUrl ? "Đổi ảnh" : "Chọn ảnh"}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onPick} disabled={busy} className="sr-only" />
            </label>
            {avatarUrl && (
              <form action={remove}>
                <button type="submit" disabled={busy} className={btnSecondary}>
                  Xóa ảnh
                </button>
              </form>
            )}
          </div>
          <p className="text-xs text-slate-500">PNG, JPG hoặc WebP. Ảnh được tự cắt vuông ở giữa. Mọi người dùng đã đăng nhập đều thấy ảnh này.</p>
        </div>
      </div>
      {shown?.message && (
        <p role={shown.ok ? "status" : "alert"} className={`rounded-lg px-3 py-2 text-sm ${shown.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {shown.message}
        </p>
      )}
    </div>
  );
}
