import fs from 'node:fs';
import { expect, type APIRequestContext } from '@playwright/test';
import { authorization, requireStatus, type CustomerAccount } from '@/helpers/customer-account';
import { testFile } from '@/helpers/test-files';

export type VerificationData = {
  idCardFront: string;
  idCardBack: string;
  selfie: string;
  profile: Record<string, string | number | boolean>;
  documents: { type: string; file: string }[];
};

const upload = (name: string) => fs.createReadStream(testFile(name));

/** Takes the customer through the four steps and submits them, all through the API. */
export async function submitVerification(
  request: APIRequestContext,
  customer: CustomerAccount,
  data: VerificationData,
): Promise<void> {
  const headers = authorization(customer.accessToken);

  const idCard = await request.post('/api/ekyc/id-card', {
    headers,
    multipart: { front: upload(data.idCardFront), back: upload(data.idCardBack) },
  });
  await requireStatus(idCard, 200, 'upload the ID card');
  const { fullName, dateOfBirth } = (await idCard.json()).idCard.ocr;

  const confirmed = await request.post('/api/ekyc/id-card/confirm', {
    headers,
    data: { fullName, dateOfBirth },
  });
  await requireStatus(confirmed, 200, 'confirm the ID card');

  const selfie = await request.post('/api/ekyc/selfie', {
    headers,
    multipart: { selfie: upload(data.selfie) },
  });
  await requireStatus(selfie, 200, 'upload the selfie');

  const profile = await request.put('/api/profile', { headers, data: data.profile });
  await requireStatus(profile, 200, 'save the personal details');

  for (const { type, file } of data.documents) {
    const document = await request.post('/api/documents', {
      headers,
      multipart: { type, file: upload(file) },
    });
    await requireStatus(document, 201, `upload ${file}`);
  }

  const submitted = await request.post('/api/onboarding/submit', { headers });
  await requireStatus(submitted, 200, 'submit the verification');
}

/** Approves the submitted verification as the bank officer, and waits until the customer has it. */
export async function approveVerification(
  request: APIRequestContext,
  customer: CustomerAccount,
  officerToken: string,
): Promise<void> {
  const headers = authorization(officerToken);

  // The case reaches the bank, and the decision the customer, a moment after the request returns.
  let caseId: string | undefined;
  await expect(async () => {
    const queue = await request.get('/api/kyc-cases', { headers });
    await requireStatus(queue, 200, 'read the verification queue');
    const cases: { id: string; phone: string | null }[] = await queue.json();
    caseId = cases.find(({ phone }) => phone === customer.phone)?.id;
    expect(caseId, 'The case is not in the queue of the bank').toBeDefined();
  }).toPass({ timeout: 15_000 });

  const decided = await request.post(`/api/kyc-cases/${caseId}/decision`, {
    headers,
    data: { decision: 'VERIFIED' },
  });
  await requireStatus(decided, 200, 'approve the verification');

  await expect(async () => {
    const onboarding = await request.get('/api/onboarding', {
      headers: authorization(customer.accessToken),
    });
    expect((await onboarding.json()).status).toBe('VERIFIED');
  }).toPass({ timeout: 15_000 });
}

/** Signs in the bank officer who decides on verifications, and returns the access token. */
export async function signInAsOfficer(request: APIRequestContext): Promise<string> {
  const { KYC_OFFICER_USERNAME: username, KYC_OFFICER_PASSWORD: password } = process.env;
  if (!username || !password) {
    throw new Error('Set KYC_OFFICER_USERNAME and KYC_OFFICER_PASSWORD to approve a verification.');
  }
  // The staff sign-in takes the username in the phone field.
  const signedIn = await request.post('/api/staff/token', { data: { phone: username, password } });
  await requireStatus(signedIn, 200, 'sign in as a bank officer');
  return (await signedIn.json()).accessToken;
}
