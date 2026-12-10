"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendJson } from "@/lib/client-api";
import { safeNext } from "@/lib/safe-next";

export default function LoginForm() {
  const router = useRouter();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setFormError("");
    setErrors({});
    try {
      await sendJson("/api/auth/login", values);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeNext(next));
      router.refresh();
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields || Object.keys(err.fields).length === 0) setFormError(err.message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}
      <Input label="Email" name="email" type="email" autoComplete="email"
        value={values.email} onChange={onChange} error={errors.email} required />
      <Input label="Password" name="password" type="password" autoComplete="current-password"
        value={values.password} onChange={onChange} error={errors.password} required />
      <Button type="submit" loading={loading} className="w-full">Log in</Button>
      <p className="text-center text-sm text-slate-500">
        New here?{" "}
        <Link href="/register" className="font-medium text-brand-600 hover:underline">Create an account</Link>
      </p>
    </form>
  );
}