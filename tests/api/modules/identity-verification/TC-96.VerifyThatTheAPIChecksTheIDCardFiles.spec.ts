import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { testFile } from '@/helpers/test-files';
import type { VerificationData } from '@/helpers/verification';

const { idCardFront: front, idCardBack: back } = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer without verification', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-96 @REGRESSION Verify that the API checks the ID card files', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Send no back: the error is for the back', async () => {
    const error = await expectError(await api.uploadIdCard({ front }), 422, 'VALIDATION');
    expect(Object.keys(error.fields ?? {})).toEqual(['back']);
  });

  await test.step('Send a text file as the front: refused with IMAGE_TYPE', async () => {
    await expectError(await api.uploadIdCard({ front: 'not-allowed.txt', back }), 422, 'IMAGE_TYPE');
  });

  await test.step('Send a front over 5 MB: refused with IMAGE_TOO_LARGE', async () => {
    // Made here, so that the repository does not have to hold a file of this size.
    const image = fs.readFileSync(testFile(front));
    const over5Mb = {
      name: 'an-over-5mb.png',
      mimeType: 'image/png',
      buffer: Buffer.concat([image, Buffer.alloc(5 * 1024 * 1024 + 1 - image.length)]),
    };
    await expectError(await api.uploadIdCard({ front: over5Mb, back }), 422, 'IMAGE_TOO_LARGE');
  });

  await test.step('Send a front of 799 x 500 pixels: refused with IMAGE_TOO_SMALL', async () => {
    await expectError(await api.uploadIdCard({ front: 'an-799x500.png', back }), 422, 'IMAGE_TOO_SMALL');
  });
});
