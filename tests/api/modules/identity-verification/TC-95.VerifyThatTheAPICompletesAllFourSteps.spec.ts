import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import type { VerificationData } from '@/helpers/verification';

type TestData = typeof import('@/shared-data-dev/api/tc-95.json');
const data = loadJsonData<TestData>('@/api/tc-95.json');
const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer without verification', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-95 @SMOKE Verify that the API completes all four steps', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Send the ID card: the name and the number are read', async () => {
    const response = await api.uploadIdCard({
      front: verification.idCardFront,
      back: verification.idCardBack,
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).idCard.ocr).toMatchObject(data.idCard);
  });

  await test.step('Confirm the ID card: it is confirmed', async () => {
    const response = await api.confirmIdCard();
    expect(response.status()).toBe(200);
    expect((await response.json()).idCard.confirmed).toBe(true);
  });

  await test.step('Send the selfie: the face matches', async () => {
    const response = await api.uploadSelfie(verification.selfie);
    expect(response.status()).toBe(200);
    expect((await response.json()).selfie.faceScore).toBe(data.faceScore);
  });

  await test.step('Send the personal details: the answer lists the required documents', async () => {
    const response = await api.saveProfile(verification.profile);
    expect(response.status()).toBe(200);
    const required = verification.documents.map(({ type }) => type);
    expect((await response.json()).requiredDocTypes.sort()).toEqual(required.sort());
  });

  await test.step('Send both documents: both are accepted', async () => {
    for (const { type, file } of verification.documents) {
      expect((await api.uploadDocument(type, file)).status()).toBe(201);
    }
  });

  await test.step('Submit: the verification is under review', async () => {
    const response = await api.submitVerification();
    expect(response.status()).toBe(200);
    expect((await response.json()).status).toBe('UNDER_REVIEW');
  });
});
