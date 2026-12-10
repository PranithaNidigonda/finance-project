"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { sendJson } from "@/lib/client-api";

export default function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (values.password !== values.confirm) {
      setErrors({ confirm: "Passwords don't match." });
      return;
    }
    setLoading(true);
    setErrors({});
    try {
      const { name, email, password } = values;
      await sendJson("/api/auth/register", { name, email, password });
      router.replace("/dashboard");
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
      <Input label="Full name" name="name" autoComplete="name"
        value={values.name} onChange={onChange} error={errors.name} required />
      <Input label="Email" name="email" type="email" autoComplete="email"
        value={values.email} onChange={onChange} error={errors.email} required />
      <Input label="Password" name="password" type="password" autoComplete="new-password"
        hint="At least 10 characters, with a letter and a number."
        value={values.password} onChange={onChange} error={errors.password} required />
      <Input label="Confirm password" name="confirm" type="password" autoComplete="new-password"
        value={values.confirm} onChange={onChange} error={errors.confirm} required />
      <Button type="submit" loading={loading} className="w-full">Create account</Button>
      <p className="text-center text-sm text-slate-500">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">Log in</Link>
      </p>
    </form>
  );
}