import fs from 'node:fs';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { authorization, type CustomerAccount } from '@/helpers/customer-account';
import { SIGN_IN_API } from '@/helpers/requests';
import { testFile } from '@/helpers/test-files';

/** The name of a file in test-files/, or a file made by the test. */
export type Upload = string | { name: string; mimeType: string; buffer: Buffer };

const upload = (file: Upload) => (typeof file === 'string' ? fs.createReadStream(testFile(file)) : file);

/** The API as one signed-in customer uses it. Every method returns the answer, also when it is an error. */
export class CustomerApi {
  private readonly headers: Record<string, string>;

  constructor(
    private readonly request: APIRequestContext,
    accessToken: string,
  ) {
    this.headers = authorization(accessToken);
  }

  getOnboarding(): Promise<APIResponse> {
    return this.request.get('/api/onboarding', { headers: this.headers });
  }

  uploadIdCard(files: { front?: Upload; back?: Upload }): Promise<APIResponse> {
    const multipart = Object.fromEntries(
      Object.entries(files).map(([side, file]) => [side, upload(file)]),
    );
    return this.request.post('/api/ekyc/id-card', { headers: this.headers, multipart });
  }

  /** Without data the customer confirms the ID card as it was read. */
  confirmIdCard(data: { fullName?: string; dateOfBirth?: string } = {}): Promise<APIResponse> {
    return this.request.post('/api/ekyc/id-card/confirm', { headers: this.headers, data });
  }

  uploadSelfie(selfie: Upload): Promise<APIResponse> {
    return this.request.post('/api/ekyc/selfie', {
      headers: this.headers,
      multipart: { selfie: upload(selfie) },
    });
  }

  saveProfile(data: Record<string, unknown>): Promise<APIResponse> {
    return this.request.put('/api/profile', { headers: this.headers, data });
  }

  uploadDocument(type: string, file: Upload): Promise<APIResponse> {
    return this.request.post('/api/documents', {
      headers: this.headers,
      multipart: { type, file: upload(file) },
    });
  }

  deleteDocument(id: string): Promise<APIResponse> {
    return this.request.delete(`/api/documents/${id}`, { headers: this.headers });
  }

  submitVerification(): Promise<APIResponse> {
    return this.request.post('/api/onboarding/submit', { headers: this.headers });
  }

  resubmitVerification(): Promise<APIResponse> {
    return this.request.post('/api/onboarding/resubmit', { headers: this.headers });
  }

  requestLoan(data: Record<string, unknown>): Promise<APIResponse> {
    return this.request.post('/api/loans', { headers: this.headers, data });
  }

  getLoans(): Promise<APIResponse> {
    return this.request.get('/api/loans', { headers: this.headers });
  }
}

/** Logs in with the phone and the password, and checks that the answer has a token. */
export async function loginToApi(
  request: APIRequestContext,
  { phone, password }: CustomerAccount,
): Promise<CustomerApi> {
  const response = await request.post(SIGN_IN_API, { data: { phone, password } });
  expect(response.status()).toBe(200);
  const { accessToken } = await response.json();
  expect(accessToken).toBeTruthy();
  return new CustomerApi(request, accessToken);
}

export type ApiError = {
  code: string;
  message: string;
  fields?: Record<string, string>;
  details?: Record<string, unknown>;
};

/** Checks the status and the error code of an answer, and returns the error for further checks. */
export async function expectError(
  response: APIResponse,
  status: number,
  code: string,
): Promise<ApiError> {
  expect(response.status()).toBe(status);
  const { error } = await response.json();
  expect(error.code).toBe(code);
  return error;
}
