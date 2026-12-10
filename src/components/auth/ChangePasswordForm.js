"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendJson } from "@/lib/client-api";

const empty = { currentPassword: "", newPassword: "", confirm: "" };

export default function ChangePasswordForm() {
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);

  const onChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setMessage({ type: "", text: "" });
  };

  async function onSubmit(e) {
    e.preventDefault();
    if (values.newPassword !== values.confirm) {
      setErrors({ confirm: "Passwords don't match." });
      return;
    }
    setLoading(true);
    setErrors({});
    try {
      await sendJson("/api/auth/change-password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setValues(empty);
      setMessage({ type: "ok", text: "Password updated. Your other devices were logged out." });
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields || Object.keys(err.fields).length === 0) {
        setMessage({ type: "error", text: err.message });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4" noValidate>
      {message.text && (
        <p role="status"
          className={`rounded-lg border px-3 py-2 text-sm ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}>
          {message.text}
        </p>
      )}
      <Input label="Current password" name="currentPassword" type="password" autoComplete="current-password"
        value={values.currentPassword} onChange={onChange} error={errors.currentPassword} required />
      <Input label="New password" name="newPassword" type="password" autoComplete="new-password"
        hint="At least 10 characters, with a letter and a number."
        value={values.newPassword} onChange={onChange} error={errors.newPassword} required />
      <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password"
        value={values.confirm} onChange={onChange} error={errors.confirm} required />
      <Button type="submit" loading={loading}>Update password</Button>
    </form>
  );
}