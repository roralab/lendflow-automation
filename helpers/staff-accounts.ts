import { loadEncryptedData } from '@/helpers/data';

export type StaffAccount = {
  username: string;
  password: string;
};

export type StaffAccounts = {
  kycOfficer: StaffAccount;
};

/** The bank staff that exist on the test environment. */
export function loadStaffAccounts(): StaffAccounts {
  return loadEncryptedData<StaffAccounts>('@/banker-web/accounts.enc');
}
