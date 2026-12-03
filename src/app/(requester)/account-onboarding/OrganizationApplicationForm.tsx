
"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { LocationPicker } from "@/components/forms/LocationPicker";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import type { CoordinatesInput } from "@/schemas/contact.schema";
import { submitOrganizationApplication } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending}>Submit application</Button>;
}

export function OrganizationApplicationForm() {
  const [state, action] = useActionState(submitOrganizationApplication, { message: "", ok: false });
  const [location, setLocation] = useState<CoordinatesInput | null>(null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.message && <Alert variant={state.ok ? "success" : "danger"}>{state.message}</Alert>}
      <FormField label="Organization type">
        {({ id, className }) => (
          <select id={id} name="organization" className={className}>
            <option value="HOSPITAL">Hospital</option>
            <option value="BLOOD_BANK">Blood bank</option>
          </select>
        )}
      </FormField>
      <FormField label="Organization name">
        {({ id, className }) => <input id={id} name="name" className={className} required maxLength={200} />}
      </FormField>
      <FormField label="Organization address">
        {({ id, className }) => <input id={id} name="address" className={className} required maxLength={300} />}
      </FormField>
      <FormField label="Contact phone">
        {({ id, className }) => <input id={id} name="phone" type="tel" className={className} required maxLength={20} />}
      </FormField>
      <p>Set the location while at the organization.</p>
      <LocationPicker value={location} onChange={setLocation} />
      <input type="hidden" name="latitude" value={location?.latitude ?? ""} />
      <input type="hidden" name="longitude" value={location?.longitude ?? ""} />
      <SubmitButton />
    </form>
  );
}
