/**
 * Iniciar sesión con correo y contraseña (req. 2).
 * Tras el login no se navega aquí: la sesión llega por el AuthProvider
 * y el layout de (auth) redirige a las tabs.
 */

import React from "react";
import { useRouter } from "expo-router";
import { Alert as VAlert, Button } from "@/theme/components.native";
import { AuthFormLayout } from "@/components/AuthFormLayout";
import { AuthSwitchLink } from "@/components/AuthSwitchLink";
import { EmailField, PasswordField } from "@/components/AuthFields";
import { useAuth } from "@/providers/AuthProvider";
import { loginSchema } from "@/features/auth/schemas";
import { AUTH_FLOW } from "@/features/auth/messages";
import { useAuthForm } from "@/features/auth/use-auth-form";

export default function Login() {
  const router = useRouter();
  const { signIn } = useAuth();
  const form = useAuthForm({
    schema: loginSchema,
    initial: { email: "", password: "" },
    flow: AUTH_FLOW.Login,
    onValid: (v) => signIn(v.email, v.password),
  });

  return (
    <AuthFormLayout
      title="Inicia sesión"
      subtitle="Para ver tus reservas y los pagos que tienes en custodia."
      footer={<AuthSwitchLink prompt="¿No tienes cuenta?" action="Crear cuenta" onPress={() => router.replace("/register")} />}
    >
      <EmailField value={form.values.email} onChange={form.setField("email")} error={form.errors.email} />
      <PasswordField
        value={form.values.password}
        onChange={form.setField("password")}
        error={form.errors.password}
        isNew={false}
        onSubmit={form.submit}
      />
      {form.failure ? <VAlert tone="destructive" title={form.failure.title}>{form.failure.body}</VAlert> : null}
      <Button size="lg" loading={form.pending} disabled={form.pending} onPress={form.submit}>
        {form.pending ? "Entrando…" : "Iniciar sesión"}
      </Button>
    </AuthFormLayout>
  );
}
