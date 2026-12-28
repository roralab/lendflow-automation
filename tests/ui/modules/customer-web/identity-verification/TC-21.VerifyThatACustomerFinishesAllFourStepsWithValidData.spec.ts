import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { testFile } from '@/helpers/test-files';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-21.json');
const data = loadJsonData<TestData>('@/customer-web/tc-21.json');

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer without verification, open the sign-in page', async ({ request, ui }) => {
  test.slow(); // Eleven steps and five uploads.
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await ui.CustomerWeb.Login.open();
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-21 @SMOKE Verify that a customer finishes all four steps with valid data', async ({ page, ui }) => {
  const { Login, Requests, Identity, Details, Documents, Review, VerificationStatus } = ui.CustomerWeb;

  await test.step('Login to the system: the "Your requests" page opens', async () => {
    await Login.login(customer.phone, customer.password);
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.title).toHaveText('Your requests');
  });

  await test.step('Click "Continue" on the verification request: step 1 opens', async () => {
    await Requests.continueVerification();
    await expect(Identity.title).toHaveText('Verify your identity');
    await expect(Identity.currentStep).toContainText('Identity');
  });

  await test.step('Choose both photos of the ID card: their names show without an error', async () => {
    await Identity.chooseIdCard(testFile(data.idCard.front), testFile(data.idCard.back));
    await expect(Identity.front).toContainText(data.idCard.front);
    await expect(Identity.back).toContainText(data.idCard.back);
    await expect(Identity.errors).toHaveCount(0);
  });

  await test.step('Click "Read my ID card": the details on the card show', async () => {
    await Identity.readIdCard();
    await expect(Identity.fullNameInput).toHaveValue(data.idCard.fullName);
    await expect(Identity.dateOfBirthInput).toHaveValue(data.idCard.dateOfBirth);
    await expect(Identity.idNumber).toHaveText(data.idCard.number);
  });

  await test.step('Click "These details are correct": the selfie part shows', async () => {
    await Identity.confirmDetails();
    await expect(Identity.selfieTitle).toBeVisible();
  });

  await test.step('Choose a selfie and click "Check my selfie": the identity check passes', async () => {
    await Identity.checkSelfie(testFile(data.selfie.file));
    await expect(Identity.passedCard).toContainText('Identity check passed');
    await expect(Identity.faceMatch).toHaveText(data.selfie.faceMatch);
  });

  await test.step('Click "Continue": step 2 opens', async () => {
    await Identity.continueToDetails();
    await expect(Details.title).toHaveText('About you');
    await expect(Details.currentStep).toContainText('Personal details');
  });

  await test.step('Enter the details and click "Save and continue": step 3 asks for two documents', async () => {
    await Details.enterDetails(data.details);
    await Details.saveAndContinue();
    await expect(Documents.title).toHaveText('Upload documents');
    await expect(Documents.currentStep).toContainText('Documents');
    await expect(Documents.proofOfIncome).toBeVisible();
    await expect(Documents.employmentContract).toBeVisible();
  });

  await test.step('Upload both documents: they show in the list and "Continue" can be clicked', async () => {
    await Documents.uploadProofOfIncome(testFile(data.documents.proofOfIncome));
    await Documents.uploadEmploymentContract(testFile(data.documents.employmentContract));
    await expect(Documents.proofOfIncome).toContainText(data.documents.proofOfIncome);
    await expect(Documents.employmentContract).toContainText(data.documents.employmentContract);
    await expect(Documents.continueButton).toBeEnabled();
  });

  await test.step('Click "Continue": step 4 shows everything that was entered', async () => {
    await Documents.continueToReview();
    await expect(Review.title).toHaveText('Review and submit');
    await expect(Review.currentStep).toContainText('Review');
    await expect(Review.values).toHaveText(data.review);
  });

  await test.step('Click "Submit for review": the verification is under review', async () => {
    await Review.submitForReview();
    await expect(VerificationStatus.status).toHaveText('Under review');
    await expect(VerificationStatus.underReviewCard).toContainText("We're reviewing your details");
  });
});
