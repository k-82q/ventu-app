/**
 * Crear cuenta con nombre, correo y contraseña (req. 3).
 * Si Supabase exige confirmar el correo, se muestra «Revisa tu correo»
 * en vez de entrar (req. 3.3). Si no, la sesión llega por el
 * AuthProvider y el layout de (auth) redirige a las tabs.
 */

import React from "react";
import { useRouter } from "expo-router";
import { Alert as VAlert, Button, Field, Input } from "@/theme/components.native";
import { AuthFormLayout } from "@/components/AuthFormLayout";
import { AuthSwitchLink } from "@/components/AuthSwitchLink";
import { EmailField, PasswordField } from "@/components/AuthFields";
import { LegalConsentList } from "@/components/LegalConsentList";
import { useAuth } from "@/providers/AuthProvider";
import { registerSchema } from "@/features/auth/schemas";
import { AUTH_FLOW } from "@/features/auth/messages";
import { useAuthForm } from "@/features/auth/use-auth-form";
import { useLegalDocuments } from "@/features/auth/use-legal-documents";

export default function Register() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const legalDocs = useLegalDocuments();
  const [accepted, setAccepted] = React.useState<Record<string, boolean>>({});
  const toggleAccepted = (slug: string) => setAccepted((prev) => ({ ...prev, [slug]: !prev[slug] }));
  const allAccepted = !!legalDocs.data?.length && legalDocs.data.every((doc) => accepted[doc.slug]);

  const form = useAuthForm({
    schema: registerSchema,
    initial: { fullName: "", email: "", password: "" },
    flow: AUTH_FLOW.Register,
    onValid: async (v) => {
      const acceptances = (legalDocs.data ?? []).map((doc) => ({ slug: doc.slug, version: doc.version }));
      const result = await signUp(v.email, v.password, v.fullName, acceptances);
      if (result.needsEmailConfirmation) setSentTo(v.email);
    },
  });
  const toLogin = () => router.replace("/login");

  if (sentTo) return <CheckEmail email={sentTo} onLogin={toLogin} />;

  return (
    <AuthFormLayout
      title="Crea tu cuenta"
      subtitle="Reserva maestros verificados y paga en custodia hasta que el trabajo quede conforme."
      footer={<AuthSwitchLink prompt="¿Ya tienes cuenta?" action="Iniciar sesión" onPress={toLogin} />}
    >
      <Field label="Nombre y apellido" error={form.errors.fullName}>
        <Input
          value={form.values.fullName}
          onChangeText={form.setField("fullName")}
          placeholder="Carlos Rojas"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          accessibilityLabel="Nombre y apellido"
          error={!!form.errors.fullName}
        />
      </Field>
      <EmailField value={form.values.email} onChange={form.setField("email")} error={form.errors.email} />
      <PasswordField
        value={form.values.password}
        onChange={form.setField("password")}
        error={form.errors.password}
        isNew
        onSubmit={form.submit}
      />
      <LegalConsentList
        documents={legalDocs.data}
        isPending={legalDocs.isPending}
        isError={legalDocs.isError}
        accepted={accepted}
        onToggle={toggleAccepted}
      />
      {form.failure ? <VAlert tone="destructive" title={form.failure.title}>{form.failure.body}</VAlert> : null}
      <Button size="lg" loading={form.pending} disabled={form.pending || !allAccepted} onPress={form.submit}>
        {form.pending ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
    </AuthFormLayout>
  );
}

function CheckEmail({ email, onLogin }: { email: string; onLogin: () => void }) {
  return (
    <AuthFormLayout title="Revisa tu correo" subtitle={`Te enviamos un enlace a ${email} para confirmar tu cuenta.`}>
      <VAlert tone="neutral" title="Confirma para poder entrar">
        Abre el enlace del correo y vuelve aquí para iniciar sesión. Si no lo ves, revisa la carpeta de spam.
      </VAlert>
      <Button size="lg" variant="outline" onPress={onLogin}>
        Ir a iniciar sesión
      </Button>
    </AuthFormLayout>
  );
}
