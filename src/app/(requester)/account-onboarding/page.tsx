
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClassName } from "@/components/ui/Button";
import { protectPage } from "@/lib/auth/protect";
import { getOwnOrganizationApplications } from "@/services/organizationApplicationService";
import { startDonorOnboarding } from "./actions";
import { OrganizationApplicationForm } from "./OrganizationApplicationForm";

export default async function AccountOnboardingPage() {
  const user = await protectPage();
  const { hospital, bloodBank } = await getOwnOrganizationApplications(user.id);
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <PageHeader title="Donor and organization onboarding" />
      <form action={startDonorOnboarding}>
        <button className={buttonClassName({ variant: "secondary" })}>Set up your donor profile</button>
      </form>
      <section aria-labelledby="organization-application" className="flex flex-col gap-3">
        <h2 id="organization-application" className="text-h3">Apply as an organization</h2>
        {hospital && <p>Hospital application is {hospital.verification_status.toLowerCase()}. {hospital.rejection_reason}</p>}
        {bloodBank && <p>Blood bank application is {bloodBank.verification_status.toLowerCase()}. {bloodBank.rejection_reason}</p>}
        <OrganizationApplicationForm />
      </section>
    </div>
  );
}
