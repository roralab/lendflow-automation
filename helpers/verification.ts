import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { authorization, requireStatus, type CustomerAccount } from '@/helpers/customer-account';
import { CustomerApi } from '@/helpers/customer-api';
import type { StaffAccount } from '@/helpers/staff-accounts';

export type VerificationData = {
  idCardFront: string;
  idCardBack: string;
  selfie: string;
  profile: Record<string, string | number | boolean>;
  documents: { type: string; file: string }[];
};

/** How far a customer can be in the verification, in this order. */
const STAGES = [
  'ID_CARD_READ',
  'ID_CARD_CONFIRMED',
  'IDENTITY_PASSED',
  'DETAILS_SAVED',
  'DOCUMENTS_UPLOADED',
  'SUBMITTED',
] as const;

export type VerificationStage = (typeof STAGES)[number];

/** Takes the customer through the verification up to and including `stage`, all through the API. */
export async function prepareVerification(
  request: APIRequestContext,
  customer: CustomerAccount,
  data: VerificationData,
  stage: VerificationStage,
): Promise<void> {
  const api = new CustomerApi(request, customer.accessToken);
  const steps: Record<VerificationStage, () => Promise<void>> = {
    ID_CARD_READ: async () => {
      const idCard = await api.uploadIdCard({ front: data.idCardFront, back: data.idCardBack });
      await requireStatus(idCard, 200, 'upload the ID card');
    },
    ID_CARD_CONFIRMED: async () => {
      await requireStatus(await api.confirmIdCard(), 200, 'confirm the ID card');
    },
    IDENTITY_PASSED: async () => {
      await requireStatus(await api.uploadSelfie(data.selfie), 200, 'upload the selfie');
    },
    DETAILS_SAVED: async () => {
      await requireStatus(await api.saveProfile(data.profile), 200, 'save the personal details');
    },
    DOCUMENTS_UPLOADED: async () => {
      for (const { type, file } of data.documents) {
        await requireStatus(await api.uploadDocument(type, file), 201, `upload ${file}`);
      }
    },
    SUBMITTED: async () => {
      await requireStatus(await api.submitVerification(), 200, 'submit the verification');
    },
  };
  for (const step of STAGES.slice(0, STAGES.indexOf(stage) + 1)) await steps[step]();
}

/** Takes the customer through the four steps and submits them, all through the API. */
export async function submitVerification(
  request: APIRequestContext,
  customer: CustomerAccount,
  data: VerificationData,
): Promise<void> {
  await prepareVerification(request, customer, data, 'SUBMITTED');
}

/** The cases of the customer that wait for a decision of the bank. */
export async function pendingCaseIds(
  request: APIRequestContext,
  customer: CustomerAccount,
  officerToken: string,
): Promise<string[]> {
  const queue = await request.get('/api/kyc-cases', { headers: authorization(officerToken) });
  await requireStatus(queue, 200, 'read the verification queue');
  const cases: { id: string; phone: string | null }[] = await queue.json();
  return cases.filter(({ phone }) => phone === customer.phone).map(({ id }) => id);
}

/** Waits until the case has reached the bank, which is a moment after the customer submitted it. */
export async function waitForPendingCase(
  request: APIRequestContext,
  customer: CustomerAccount,
  officerToken: string,
): Promise<string> {
  let caseId: string | undefined;
  await expect(async () => {
    [caseId] = await pendingCaseIds(request, customer, officerToken);
    expect(caseId, 'The case is not in the queue of the bank').toBeDefined();
  }).toPass({ timeout: 15_000 });
  return caseId as string;
}

/** Waits until the customer has the decision of the bank. */
export async function waitForStatus(
  request: APIRequestContext,
  customer: CustomerAccount,
  status: string,
): Promise<void> {
  const api = new CustomerApi(request, customer.accessToken);
  await expect(async () => {
    expect((await (await api.getOnboarding()).json()).status).toBe(status);
  }).toPass({ timeout: 15_000 });
}

/** Sends a decision of the bank officer, and returns the answer. */
export function decideOnVerification(
  request: APIRequestContext,
  caseId: string,
  officerToken: string,
  decision: { decision: string; docTypes?: string[]; note?: string },
): Promise<APIResponse> {
  return request.post(`/api/kyc-cases/${caseId}/decision`, {
    headers: authorization(officerToken),
    data: decision,
  });
}

/** Approves the submitted verification as the bank officer, and waits until the customer has it. */
export async function approveVerification(
  request: APIRequestContext,
  customer: CustomerAccount,
  officerToken: string,
): Promise<void> {
  const caseId = await waitForPendingCase(request, customer, officerToken);
  const decided = await decideOnVerification(request, caseId, officerToken, { decision: 'VERIFIED' });
  await requireStatus(decided, 200, 'approve the verification');
  await waitForStatus(request, customer, 'VERIFIED');
}

/** Signs in the bank officer who decides on verifications, and returns the access token. */
export async function signInAsOfficer(
  request: APIRequestContext,
  { username, password }: StaffAccount,
): Promise<string> {
  // The staff sign-in takes the username in the phone field.
  const signedIn = await request.post('/api/staff/token', { data: { phone: username, password } });
  await requireStatus(signedIn, 200, 'sign in as a bank officer');
  return (await signedIn.json()).accessToken;
}
